/**
 * End-to-end checks against a throwaway PostgreSQL database.
 *   TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:5432/postgres node --test tests/api-flows.test.js
 * Each run creates its own new database on that local server and drops only that one,
 * so existing databases are never touched.
 */
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const path = require('path');
const { execFileSync } = require('child_process');

const url = process.env.TEST_DATABASE_URL || '';
const local = /@(127\.0\.0\.1|localhost)[:/]/.test(url);
const dbName = `crm_flow_${Date.now()}_${process.pid}`;
const PASSWORD = 'Passw0rd!x';

describe('API flows', { skip: !local && 'TEST_DATABASE_URL (localhost) is not set' }, () => {
  const realFetch = global.fetch;
  const outbound = [];
  const gateway = {};
  let base;
  let server;
  let db;
  let owner;
  let other;
  let staff;
  let instructor;

  function client() {
    const jar = {};
    const call = async (method, route, body, headers = {}) => {
      const raw = typeof body === 'string';
      const res = await realFetch(`${base}/api${route}`, {
        method,
        headers: {
          'content-type': 'application/json',
          cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '),
          ...(jar.tusion_csrf ? { 'x-csrf-token': jar.tusion_csrf } : {}),
          ...headers,
        },
        body: raw ? body : body ? JSON.stringify(body) : undefined,
      });
      for (const line of res.headers.getSetCookie()) {
        const [, key, value] = /^([^=]+)=([^;]*)/.exec(line);
        if (value) jar[key] = value;
        else delete jar[key];
      }
      const text = await res.text();
      let json = text;
      try {
        json = JSON.parse(text);
      } catch {
        /* not JSON */
      }
      return { status: res.status, body: json };
    };
    call.jar = jar;
    return call;
  }

  async function register(name) {
    const call = client();
    const email = `${name}@t.local`;
    const res = await call('POST', '/auth/register', { name, email, password: PASSWORD });
    assert.equal(res.status, 201);
    const user = await db.user.findUnique({ where: { email } });
    return { call, email, user, tenantId: user.activeTenantId };
  }

  async function member(name, role, tenantId) {
    const { password } = owner.user;
    const email = `${name}@t.local`;
    const user = await db.user.create({
      data: {
        name,
        email,
        password,
        onboardingCompleted: true,
        activeTenantId: tenantId,
        memberships: { create: { tenantId, role, status: 'active' } },
      },
    });
    const call = client();
    const login = await call('POST', '/auth/login', { email, password: PASSWORD });
    assert.equal(login.status, 200);
    return { call, email, user, login };
  }

  const smsCode = () => /code: (\d{6})/.exec(new URLSearchParams(outbound.at(-1).body).get('Body'))[1];
  const setSettings = (tenantId, settings) => db.tenant.update({ where: { id: tenantId }, data: { settings } });
  const totp = (secret) => require('../src/utils/totp').totp(secret);

  async function onServer(sql) {
    const { PrismaClient } = require('@prisma/client');
    const admin = new PrismaClient({ datasources: { db: { url } } });
    await admin.$executeRawUnsafe(sql);
    await admin.$disconnect();
  }

  before(async () => {
    const testUrl = new URL(url);
    testUrl.pathname = `/${dbName}`;
    await onServer(`CREATE DATABASE "${dbName}"`);
    Object.assign(process.env, {
      DATABASE_URL: testUrl.href,
      NODE_ENV: 'production',
      JWT_SECRET: 'flow-test-secret-0123456789abcdef',
      SECRETS_ENCRYPTION_KEY: 'flow-test-encryption-0123456789',
      BCRYPT_ROUNDS: '4',
      RATE_LIMIT_MAX: '100000',
      AUTH_RATE_LIMIT_MAX: '100000',
      OTP_RATE_LIMIT_MAX: '100000',
      EMAIL_ENABLED: 'false',
      AI_ENABLED: 'false',
      SMS_ENABLED: 'true',
      TWILIO_ACCOUNT_SID: 'ACplatform',
      TWILIO_AUTH_TOKEN: 'x',
      TWILIO_FROM: '+100',
      WHATSAPP_ENABLED: 'false',
      RAZORPAY_KEY_ID: 'rk',
      RAZORPAY_KEY_SECRET: 'rs',
      RAZORPAY_WEBHOOK_SECRET: 'whsec',
    });
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      cwd: path.join(__dirname, '..'),
      stdio: 'pipe',
    });
    global.fetch = async (target, options = {}) => {
      outbound.push({ url: String(target), body: String(options.body || ''), headers: options.headers });
      const answer = gateway[new URL(String(target)).hostname] || {};
      return new Response(JSON.stringify(answer), { status: answer.httpStatus || 200 });
    };
    console.log = () => {};
    const app = require('../src/app');
    db = require('../src/config/db').masterPrisma;
    await require('../src/services/platformBootstrap').bootstrapPlatform();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    base = `http://127.0.0.1:${server.address().port}`;
    owner = await register('owner');
    other = await register('other');
    // The trial allows three users, which the invite checks would exceed.
    const roomy = await db.plan.findUnique({ where: { code: 'premium' } });
    await db.subscription.update({ where: { tenantId: owner.tenantId }, data: { planId: roomy.id } });
    staff = await member('staff', 'staff', owner.tenantId);
    instructor = await member('instructor', 'instructor', owner.tenantId);
  });

  after(async () => {
    global.fetch = realFetch;
    server?.close();
    await db?.$disconnect();
    await onServer(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  });

  describe('sign-in', () => {
    it('sends an OTP only to the contact of the account it opens', async () => {
      outbound.length = 0;
      const attacker = client();
      const res = await attacker('POST', '/auth/otp/request', { phone: '8111111111', email: owner.email });
      assert.equal(res.status, 200);
      assert.equal(outbound.length, 0);
    });

    it('does not send to a number shared by two accounts', async () => {
      await db.user.updateMany({
        where: { id: { in: [owner.user.id, other.user.id] } },
        data: { mobile: '9000000001' },
      });
      outbound.length = 0;
      await client()('POST', '/auth/otp/request', { phone: '9000000001' });
      assert.equal(outbound.length, 0);
    });

    it('stops after five wrong codes, even if the sixth is right', async () => {
      await db.user.update({ where: { id: owner.user.id }, data: { mobile: '+91 90000 00002' } });
      const call = client();
      await call('POST', '/auth/otp/request', { phone: '9000000002' });
      const code = smsCode();
      const wrong = code === '111111' ? '222222' : '111111';
      const tries = await Promise.all(
        Array.from({ length: 8 }, () => call('POST', '/auth/otp/verify', { phone: '9000000002', code: wrong }))
      );
      assert.ok(tries.every((t) => t.status === 400));
      assert.equal((await call('POST', '/auth/otp/verify', { phone: '9000000002', code })).status, 400);

      await call('POST', '/auth/otp/request', { phone: '9000000002' });
      const ok = await call('POST', '/auth/otp/verify', { phone: '9000000002', code: smsCode() });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.user.email, owner.email);
    });

    it('asks for MFA after OTP and never accepts the MFA token as a session', async () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      await db.user.update({ where: { id: owner.user.id }, data: { mfaEnabled: true, mfaSecret: secret } });
      const call = client();
      await call('POST', '/auth/otp/request', { phone: '9000000002' });
      const res = await call('POST', '/auth/otp/verify', { phone: '9000000002', code: smsCode() });
      assert.equal(res.body.mfaRequired, true);
      assert.equal(call.jar.tusion_access, undefined);

      const { mfaToken } = res.body;
      const bearer = await client()('GET', '/auth/me', null, { authorization: `Bearer ${mfaToken}` });
      assert.equal(bearer.status, 401);

      // Turning MFA off or replacing it needs a current code.
      assert.equal((await owner.call('POST', '/auth/mfa/setup', {})).status, 400);
      assert.equal((await owner.call('PUT', '/auth/mfa', { enabled: false })).status, 400);
      const good = await call('POST', '/auth/mfa/verify', { mfaToken, code: totp(secret) });
      assert.equal(good.status, 200);

      for (let i = 0; i < 5; i += 1) await call('POST', '/auth/mfa/verify', { mfaToken, code: 'WRONG' });
      const locked = await call('POST', '/auth/mfa/verify', { mfaToken, code: totp(secret) });
      assert.equal(locked.status, 429);
      await db.otpChallenge.deleteMany({ where: { purpose: 'mfa_failure' } });
      const off = await owner.call('PUT', '/auth/mfa', { enabled: false, code: totp(secret) });
      assert.equal(off.status, 200);
    });

    it('keeps the password of an existing account when it accepts an invite', async () => {
      const invited = await owner.call('POST', '/auth/members/invite', { email: other.email, role: 'staff' });
      assert.equal(invited.status, 201, JSON.stringify(invited.body));
      const { inviteToken } = await db.membership.findFirst({
        where: { tenantId: owner.tenantId, userId: other.user.id },
      });
      const stolen = await client()('POST', '/auth/invites/accept', { token: inviteToken, password: 'attacker-pass' });
      assert.equal(stolen.status, 401);
      const accepted = await client()('POST', '/auth/invites/accept', { token: inviteToken, password: PASSWORD });
      assert.equal(accepted.status, 200);
      await db.membership.deleteMany({ where: { tenantId: owner.tenantId, userId: other.user.id } });
      await db.user.update({ where: { id: other.user.id }, data: { activeTenantId: other.tenantId } });
    });

    it('lets a new person set a password once, and gives a disabled one no free workspace', async () => {
      await owner.call('POST', '/auth/members/invite', { email: 'new@t.local', role: 'staff' });
      const row = await db.membership.findFirst({ where: { invitedEmail: 'new@t.local' } });
      const token = row.inviteToken;
      const short = await client()('POST', '/auth/invites/accept', { token, password: 'short' });
      assert.equal(short.status, 400);
      const ok = await client()('POST', '/auth/invites/accept', { token, name: 'New', password: PASSWORD });
      assert.equal(ok.status, 200);
      await owner.call('DELETE', `/auth/members/${row.id}`);
      const login = await client()('POST', '/auth/login', { email: 'new@t.local', password: PASSWORD });
      assert.equal(login.status, 403);
      assert.equal(await db.membership.count({ where: { userId: row.userId } }), 1);
    });
  });

  describe('billing', () => {
    const subscription = () =>
      db.subscription.findUnique({ where: { tenantId: owner.tenantId }, include: { plan: true } });
    const sign = (text, secret) => crypto.createHmac('sha256', secret).update(text).digest('hex');

    async function checkout(body) {
      gateway['api.razorpay.com'] = { id: `order_${crypto.randomBytes(4).toString('hex')}` };
      const res = await owner.call('POST', '/billing/checkout', body);
      assert.equal(res.status, 200, JSON.stringify(res.body));
      return res.body;
    }

    it('activates only what was paid for', async () => {
      const cheap = await checkout({ planCode: 'basic', billingCycle: 'monthly', provider: 'dev' });
      assert.equal(cheap.provider, 'razorpay');
      const unpaid = await owner.call('POST', '/billing/confirm', {
        invoiceId: cheap.invoiceId, planCode: 'premium', billingCycle: 'yearly', provider: 'dev',
      });
      assert.equal(unpaid.status, 400);

      // A valid signature for one order does not pay another invoice.
      const big = await checkout({ planCode: 'premium', billingCycle: 'yearly' });
      const proof = {
        razorpay_order_id: cheap.orderId,
        razorpay_payment_id: 'pay_1',
        razorpay_signature: sign(`${cheap.orderId}|pay_1`, 'rs'),
      };
      assert.equal((await owner.call('POST', '/billing/confirm', { invoiceId: big.invoiceId, ...proof })).status, 400);

      const paid = await owner.call('POST', '/billing/confirm', {
        invoiceId: cheap.invoiceId, planCode: 'premium', billingCycle: 'yearly', ...proof,
      });
      assert.equal(paid.status, 200);
      const sub = await subscription();
      assert.deepEqual([sub.plan.code, sub.billingCycle, sub.status], ['basic', 'monthly', 'active']);
    });

    it('activates from a signed webhook once', async () => {
      const order = await checkout({ planCode: 'standard', billingCycle: 'yearly' });
      const event = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: { entity: { id: 'pay_2', order_id: order.orderId, amount: order.amount * 100, currency: 'INR' } },
        },
      });
      const send = (signature) =>
        client()('POST', '/billing/webhook/razorpay', event, { 'x-razorpay-signature': signature });
      assert.equal((await send('bad')).status, 400);
      assert.equal((await subscription()).plan.code, 'basic');
      assert.equal((await send(sign(event, 'whsec'))).status, 200);
      const first = await subscription();
      assert.deepEqual([first.plan.code, first.billingCycle], ['standard', 'yearly']);
      await send(sign(event, 'whsec'));
      assert.deepEqual((await subscription()).currentPeriodEnd, first.currentPeriodEnd);
    });

    it('checks the Cashfree amount against the invoice', async () => {
      Object.assign(process.env, { CASHFREE_APP_ID: 'a', CASHFREE_SECRET_KEY: 'cs' });
      gateway['sandbox.cashfree.com'] = { order_id: 'cf_1', payment_session_id: 's' };
      const order = await owner.call('POST', '/billing/checkout', { planCode: 'premium', provider: 'cashfree' });
      gateway['sandbox.cashfree.com'] = { order_status: 'PAID', order_amount: 1, order_currency: 'INR' };
      const { invoiceId } = order.body;
      assert.equal((await owner.call('POST', '/billing/confirm', { invoiceId })).status, 400);
      gateway['sandbox.cashfree.com'].order_amount = order.body.amount;
      assert.equal((await owner.call('POST', '/billing/confirm', { invoiceId })).status, 200);
      delete process.env.CASHFREE_APP_ID;
    });

    it('answers bad input with 400 and unknown ids with 404', async () => {
      assert.equal((await owner.call('POST', '/students', {})).status, 400);
      const missing = await owner.call('DELETE', '/batches/00000000-0000-0000-0000-000000000000');
      assert.equal(missing.status, 404);
    });

    it('refuses the simulated gateway in production and free "Custom" plans', async () => {
      const keyId = process.env.RAZORPAY_KEY_ID;
      delete process.env.RAZORPAY_KEY_ID;
      assert.equal((await owner.call('POST', '/billing/checkout', { planCode: 'basic', provider: 'dev' })).status, 503);
      process.env.RAZORPAY_KEY_ID = keyId;
      assert.equal((await owner.call('POST', '/billing/checkout', { planCode: 'custom' })).status, 400);
    });
  });

  describe('roles and data exposure', () => {
    it('never returns tokens or payroll with the profile', async () => {
      await setSettings(owner.tenantId, {
        timeZone: 'Asia/Kolkata',
        messagingApis: { whatsapp: { token: 'WA-SECRET' } },
        payrollRuns: [{ id: 'x', net: 98765 }],
      });
      for (const call of [instructor.call, owner.call]) {
        const me = JSON.stringify((await call('GET', '/auth/me')).body);
        assert.doesNotMatch(me, /WA-SECRET|98765/);
        assert.match(me, /Asia\/Kolkata/);
      }
      const saved = await owner.call('PUT', '/auth/tenant', { settings: { messagingApis: {}, language: 'ta' } });
      assert.equal(saved.status, 200);
      const { settings } = await db.tenant.findUnique({ where: { id: owner.tenantId } });
      assert.equal(settings.messagingApis.whatsapp.token, 'WA-SECRET');
      assert.equal(settings.language, 'ta');
    });

    it('limits an instructor and follows the saved permission matrix', async () => {
      const student = (await owner.call('POST', '/students', { name: 'S', monthlyFee: 500 })).body;
      const payment = { student: student.id, amount: 500, month: 1, year: 2026, dueDate: '2026-01-05' };
      await db.instructor.create({ data: { tenantId: owner.tenantId, name: 'I', userId: instructor.user.id } });
      for (const [method, route, body] of [
        ['POST', '/payments', payment],
        ['GET', '/payments'],
        ['POST', '/students', { name: 'x' }],
        ['PUT', `/students/${student.id}`, { monthlyFee: 1 }],
        ['GET', '/centre-desk/payroll'],
        ['GET', '/centre-desk/expenses'],
        ['GET', '/reports/fees'],
        ['PUT', '/auth/onboarding', { instituteName: 'Renamed' }],
        ['POST', '/modules', { name: 'x' }],
      ]) {
        const res = await instructor.call(method, route, body);
        assert.equal(res.status, 403, `${method} ${route}`);
      }
      const marked = await instructor.call('POST', '/attendance/mark', { student: student.id, status: 'present' });
      assert.equal(marked.status, 400, 'student outside the instructor batches');

      assert.equal((await staff.call('POST', '/payments', payment)).status, 201);
      const matrix = { settings: { rolePermissions: { staff: { 'fees.manage': false } } } };
      assert.equal((await owner.call('PUT', '/system-settings', matrix)).status, 200);
      assert.equal((await staff.call('POST', '/payments', { ...payment, month: 2 })).status, 403);
      assert.equal((await staff.call('GET', '/payments')).status, 200);
      await owner.call('PUT', '/system-settings', { settings: { rolePermissions: {} } });
    });

    it('rejects ids of another business', async () => {
      const batch = (await owner.call('POST', '/batches', { name: 'A' })).body.batch;
      assert.equal((await other.call('POST', '/students', { name: 'X', batchRefId: batch.id })).status, 400);
      const teacher = await db.instructor.findFirst({ where: { tenantId: owner.tenantId } });
      assert.equal((await other.call('POST', '/batches', { name: 'B', instructor: teacher.id })).status, 400);
      const module = await db.customModule.findFirst({ where: { tenantId: owner.tenantId } });
      assert.equal((await other.call('POST', '/forms', { name: 'F', moduleId: module.id })).status, 400);
    });
  });

  describe('platform', () => {
    let root;
    before(async () => {
      root = await register('root');
      await db.user.update({ where: { id: root.user.id }, data: { isSuperAdmin: true } });
    });

    it('keeps Super Admin plan edits', async () => {
      const plan = await db.plan.findUnique({ where: { code: 'basic' } });
      await root.call('PATCH', `/platform/plans/${plan.id}`, { priceMonthly: 750 });
      await owner.call('GET', '/billing/plans');
      await require('../src/services/platformBootstrap').bootstrapPlatform();
      assert.equal((await db.plan.findUnique({ where: { code: 'basic' } })).priceMonthly, 750);
    });

    it('gives an assigned plan a full period and treats "no modules" as none', async () => {
      const where = { tenantId: other.tenantId };
      await db.subscription.update({
        where,
        data: { status: 'expired', currentPeriodEnd: new Date(Date.now() - 30 * 864e5) },
      });
      assert.equal((await other.call('GET', '/students')).status, 402);
      const body = { planCode: 'premium', billingCycle: 'yearly' };
      const res = await root.call('POST', `/platform/clients/${other.tenantId}/plan`, body);
      assert.equal(res.status, 200, JSON.stringify(res.body));
      const sub = await db.subscription.findUnique({ where });
      assert.ok(sub.currentPeriodEnd - Date.now() > 360 * 864e5);
      assert.equal((await other.call('GET', '/students')).status, 200);

      await root.call('PUT', `/platform/clients/${other.tenantId}/modules`, { moduleKeys: [] });
      assert.equal((await other.call('GET', '/students')).status, 403);
      await root.call('PUT', `/platform/clients/${other.tenantId}/modules`, { moduleKeys: ['students'] });
      assert.equal((await other.call('GET', '/students')).status, 200);
      assert.equal((await other.call('GET', '/payments')).status, 403);
    });
  });

  describe('integrations', () => {
    let root;
    let at;
    before(async () => {
      root = await register('integrator');
      await db.user.update({ where: { id: root.user.id }, data: { isSuperAdmin: true } });
      at = `/platform/clients/${owner.tenantId}/integrations`;
    });

    it('lets only the Super Admin configure them', async () => {
      for (const [method, route, body] of [
        ['PUT', '/payment', { upiId: 'evil@upi' }],
        ['PUT', '/gateway', { provider: 'razorpay', keyId: 'rzp_test_x', keySecret: 's' }],
        ['PUT', '/webhook', { webhookUrl: 'https://evil.example' }],
        ['PUT', '/workspace', { customDomain: { domain: 'evil.example' } }],
      ]) {
        assert.equal((await owner.call(method, at + route, body)).status, 403, route);
        assert.equal((await client()(method, at + route, body)).status, 401, route);
      }
      const saved = [
        ['/payment', { upiId: 'Centre@Bank', payeeName: 'Centre A' }],
        ['/webhook', { webhookUrl: 'https://hook.example/x', webhooksEnabled: true }],
        ['/workspace', { customDomain: { domain: 'a.example', status: 'active' }, storage: { provider: 's3' } }],
      ];
      for (const [route, body] of saved) {
        const res = await root.call('PUT', at + route, body);
        assert.equal(res.status, 200, JSON.stringify(res.body));
      }
      const { body } = await root.call('GET', at);
      assert.deepEqual(body.feeCollection, { upiId: 'centre@bank', payeeName: 'Centre A' });
      assert.equal(body.webhook.webhookUrl, 'https://hook.example/x');
      assert.equal(body.workspace.customDomain.status, 'active');
    });

    it('accepts an unchanged form from the business and refuses a changed one', async () => {
      const loaded = (await owner.call('GET', '/system-settings/overview')).body;
      assert.equal(loaded.api.managedByPlatform, true);
      const put = (settings) => owner.call('PUT', '/system-settings', { settings });
      const { api, customDomain, storage } = loaded;
      assert.equal((await put({ api, customDomain, storage: { ...storage, maxUploadMb: 9 } })).status, 200);
      assert.equal((await put({ api: { ...api, webhookUrl: 'https://evil.example' } })).status, 403);
      assert.equal((await put({ customDomain: { ...customDomain, domain: 'evil.example' } })).status, 403);
      assert.equal((await put({ storage: { provider: 'url' } })).status, 403);

      const fees = (await owner.call('GET', '/payments/fee-collection')).body;
      assert.equal((await owner.call('PUT', '/payments/fee-collection', { ...fees, gstRate: 18 })).body.gstRate, 18);
      const swap = await owner.call('PUT', '/payments/fee-collection', { ...fees, upiId: 'evil@upi' });
      assert.equal(swap.status, 403);

      const { settings } = await db.tenant.findUnique({ where: { id: owner.tenantId } });
      assert.equal(settings.feeCollection.upiId, 'centre@bank');
      assert.equal(settings.api.webhookUrl, 'https://hook.example/x');
      assert.deepEqual([settings.storage.provider, settings.storage.maxUploadMb], ['s3', 9]);
    });

    it('keeps gateway secrets and shows the business a status only', async () => {
      const keys = { provider: 'razorpay', keyId: 'rzp_test_abc', keySecret: 'GW-SECRET', webhookSecret: 'GW-HOOK' };
      const first = await root.call('PUT', `${at}/gateway`, keys);
      assert.equal(first.status, 200, JSON.stringify(first.body));
      assert.doesNotMatch(JSON.stringify(first.body), /GW-/);
      const same = await root.call('PUT', `${at}/gateway`, { provider: 'razorpay', keyId: 'rzp_test_abc' });
      assert.equal(same.body.integration.configMeta.hasWebhookSecret, true);
      const other = await root.call('PUT', `${at}/gateway`, { provider: 'razorpay', keyId: 'rzp_test_new' });
      assert.equal(other.status, 400);

      gateway['api.razorpay.com'] = {};
      assert.equal((await root.call('POST', `${at}/gateway/test`, { provider: 'razorpay' })).status, 200);
      const sent = Buffer.from(outbound.at(-1).headers.Authorization.slice(6), 'base64').toString();
      assert.equal(sent, 'rzp_test_abc:GW-SECRET');

      await root.call('PUT', `${at}/messaging`, {
        messagingApis: { whatsapp: { enabled: true, phoneNumberId: 'PN-VIEW', token: 'WA-VIEW-9876' } },
      });
      const view = (await owner.call('GET', '/system-settings/integrations')).body;
      const list = (await owner.call('GET', '/system-settings/client-integrations')).body;
      assert.doesNotMatch(JSON.stringify([view, list]), /rzp_test|GW-|PN-VIEW|9876/);
      const status = Object.fromEntries(view.integrations.map((i) => [i.id, i.status]));
      assert.deepEqual([status.razorpay, status.whatsapp, status.cashfree], ['connected', 'connected', 'not_configured']);

      gateway['api.razorpay.com'] = { httpStatus: 401 };
      assert.equal((await root.call('POST', `${at}/gateway/test`, { provider: 'razorpay' })).status, 400);
      await root.call('POST', `${at}/gateway/disconnect`, { provider: 'razorpay' });
      const after = (await owner.call('GET', '/system-settings/integrations')).body.integrations;
      assert.equal(after.find((i) => i.id === 'razorpay').status, 'not_configured');
    });

    it('does not save the "from server env" placeholder as an account id', () => {
      const { mergeMessagingApis } = require('../src/services/messagingService');
      const next = mergeMessagingApis({}, {
        whatsapp: { phoneNumberId: '(from server env)' },
        sms: { accountSid: '(from server env)' },
      });
      assert.deepEqual([next.whatsapp.phoneNumberId, next.sms.accountSid], ['', '']);
    });
  });

  describe('business flows', () => {
    it('sends messages from the business account and stores its token encrypted', async () => {
      const { mergeMessagingApis } = require('../src/services/messagingService');
      const messagingApis = mergeMessagingApis({}, {
        whatsapp: { enabled: true, phoneNumberId: 'PN-A', token: 'WA-A' },
      });
      assert.doesNotMatch(JSON.stringify(messagingApis), /WA-A/);
      await setSettings(owner.tenantId, { messagingApis });
      const student = await db.student.create({
        data: { tenantId: owner.tenantId, name: 'M', parentPhone: '7000000001' },
      });
      outbound.length = 0;
      await require('../src/services/absentNotifyService').notifyAbsent({ student, date: new Date() });
      assert.equal(outbound.length, 1);
      assert.match(outbound[0].url, /PN-A/);
      assert.equal(outbound[0].headers.Authorization, 'Bearer WA-A');

      await setSettings(owner.tenantId, { messagingApis, featureFlags: { absent_auto_notify: false } });
      outbound.length = 0;
      await require('../src/services/absentNotifyService').notifyAbsent({ student, date: new Date() });
      assert.equal(outbound.length, 0);
    });

    it('does not lose settings saved at the same time', async () => {
      const { readTenantSettings, writeTenantSettings } = require('../src/utils/tenantSettingsList');
      const [a, b, c] = await Promise.all([1, 2, 3].map(() => readTenantSettings(null, owner.tenantId)));
      a.settings.homework = ['h'];
      b.settings.expenses = ['e'];
      c.settings.homework = ['lost?'];
      await writeTenantSettings(null, owner.tenantId, a.settings);
      await writeTenantSettings(null, owner.tenantId, b.settings);
      await assert.rejects(writeTenantSettings(null, owner.tenantId, c.settings), { statusCode: 409 });
      const { settings } = await readTenantSettings(null, owner.tenantId);
      assert.deepEqual([settings.homework, settings.expenses], [['h'], ['e']]);
    });

    it('keeps notification switches and the notification list apart', async () => {
      await owner.call('POST', '/centre-desk/notifications', { title: 'Hello' });
      const body = { settings: { notifications: { feeReceiptEmail: false } } };
      assert.equal((await owner.call('PUT', '/system-settings', body)).status, 200);
      const items = (await owner.call('GET', '/centre-desk/notifications')).body.items;
      assert.ok(items.some((i) => i.title === 'Hello'));
      const { settings } = await db.tenant.findUnique({ where: { id: owner.tenantId } });
      assert.equal(settings.notifications.feeReceiptEmail, false);
    });

    it('runs update_field on students and survives a broken action', async () => {
      const module = await db.customModule.findFirst({
        where: { tenantId: owner.tenantId, systemKey: 'students' },
      });
      await db.workflow.create({
        data: {
          tenantId: owner.tenantId,
          name: 'w',
          moduleId: module.id,
          trigger: 'create',
          actions: [
            { type: 'create_task', config: { priority: { bad: true } } },
            { type: 'update_field', config: { fieldKey: 'grade', value: '10' } },
          ],
        },
      });
      const res = await owner.call('POST', '/students', { name: 'W' });
      assert.equal(res.status, 201);
      assert.equal((await db.student.findUnique({ where: { id: res.body.id } })).grade, '10');
    });

    it('counts part payments and shows parents only what is still due', async () => {
      const student = await db.student.create({
        data: { tenantId: owner.tenantId, name: 'P', parentEmail: 'p@t.local', parentPhone: '7000000009' },
      });
      const pay = await owner.call('POST', '/payments', {
        student: student.id, amount: 1000, month: 3, year: 2026, dueDate: '2026-03-05',
      });
      const part = await owner.call('PATCH', `/payments/${pay.body.id}/partial`, { amount: 400 });
      assert.equal(part.body.status, 'partial');
      const { families } = (await owner.call('GET', '/payments/family-dues')).body;
      assert.equal(families.find((f) => f.students[0].id === student.id).totalDue, 600);

      const { generateParentToken } = require('../src/utils/generateToken');
      const token = generateParentToken({ tenantId: owner.tenantId, studentIds: [student.id] });
      const view = () => client()('GET', '/parent/dashboard', null, { authorization: `Bearer ${token}` });
      assert.equal((await view()).body.feeCollection.unpaidTotal, 600);
      assert.equal((await client()('GET', '/auth/me', null, { authorization: `Bearer ${token}` })).status, 401);
      await owner.call('PUT', '/system-settings', { settings: { parentPortal: { showFees: false } } });
      assert.equal((await view()).body.payments.length, 0);
      await owner.call('PUT', '/system-settings', { settings: { parentPortal: { enabled: false } } });
      assert.equal((await view()).status, 403);
    });

    it('lists each parent once and keeps the student contact in step', async () => {
      const add = (data) => db.student.create({ data: { tenantId: owner.tenantId, ...data } });
      await add({ name: 'N1', parentName: 'Name Only' });
      const kid = await add({ name: 'N2', parentName: 'With Phone', parentPhone: '7100000001' });
      const list = async () => (await owner.call('GET', '/parents')).body.parents;
      const count = (await list()).length;
      assert.equal((await list()).length, count);

      const parent = (await list()).find((p) => p.name === 'With Phone');
      const edit = { name: 'New Name', phone: '7100000002' };
      assert.equal((await owner.call('PATCH', `/parents/${parent.id}`, edit)).status, 200);
      const saved = await db.student.findUnique({ where: { id: kid.id } });
      assert.deepEqual([saved.parentName, saved.parentPhone], ['New Name', '7100000002']);
      assert.equal((await list()).length, count);
    });

    it('gives an unlinked form its own module and escapes names in receipts', async () => {
      const form = (await owner.call('POST', '/forms', { name: 'Enquiry', status: 'published' })).body.form;
      const sent = await owner.call('POST', `/forms/${form.id}/submit`, { values: { name: 'Z' } });
      assert.equal(sent.status, 201, JSON.stringify(sent.body));
      const module = await db.customModule.findUnique({ where: { id: sent.body.record.moduleId } });
      assert.equal(module.name, 'Enquiry');

      const { receiptEmail } = require('../src/templates/emailTemplates');
      const mail = receiptEmail({ studentName: '<img src=x>', amount: 1, month: 1, year: 2026, paidDate: new Date() });
      assert.doesNotMatch(mail.html, /<img/);
    });
  });
});
