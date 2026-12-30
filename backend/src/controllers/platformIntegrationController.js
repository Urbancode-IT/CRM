const { masterPrisma: prisma } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { readTenantSettings, writeTenantSettings } = require('../utils/tenantSettingsList');
const { writeAudit } = require('../utils/audit');
const {
  listTenantIntegrations,
  saveTenantIntegration,
  loadTenantIntegration,
  readSecretJson,
  disconnectTenantIntegration,
  markIntegrationTest,
} = require('../integrations/tenantIntegrations');
const { publicMessagingApis, mergeMessagingApis } = require('../services/messagingService');
const { verifyGatewayKeys } = require('../services/paymentProviders');
const { feeCollectionFromTenant, sanitizeVpa } = require('../utils/upiLink');
const { DEFAULT_CUSTOM_DOMAIN, DEFAULT_STORAGE } = require('../constants/systemExtras');
const nodemailer = require('nodemailer');

const DOMAIN_STATUSES = ['not_configured', 'pending_dns', 'active'];

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function audit(req, action, meta) {
  return writeAudit({
    tenantId: req.params.id,
    userId: req.user.id,
    action: `platform.integrations.${action}`,
    entityType: 'Tenant',
    entityId: req.params.id,
    meta,
  });
}

async function loadTenant(tenantId) {
  const tenant = await prisma.tenant.findUnique({ where: { id: String(tenantId) } });
  if (!tenant) {
    const err = new Error('Client not found');
    err.statusCode = 404;
    throw err;
  }
  return tenant;
}

function publicConfig(tenant, integrations) {
  const settings = tenant.settings || {};
  const { upiId, payeeName } = feeCollectionFromTenant(tenant);
  return {
    messagingApis: publicMessagingApis(settings),
    integrations,
    feeCollection: { upiId, payeeName },
    webhook: {
      webhookUrl: settings.api?.webhookUrl || '',
      webhooksEnabled: settings.api?.webhooksEnabled === true,
    },
    workspace: {
      customDomain: { ...DEFAULT_CUSTOM_DOMAIN, ...(settings.customDomain || {}) },
      storage: { provider: settings.storage?.provider || DEFAULT_STORAGE.provider },
    },
  };
}

const getClientIntegrations = asyncHandler(async (req, res) => {
  const tenant = await loadTenant(req.params.id);
  const integrations = await listTenantIntegrations(tenant.id);
  res.json(publicConfig(tenant, integrations));
});

const saveClientMessaging = asyncHandler(async (req, res) => {
  const tenant = await loadTenant(req.params.id);
  const incoming = req.body?.messagingApis;
  if (!incoming || typeof incoming !== 'object') {
    res.status(400);
    throw new Error('messagingApis object required');
  }
  const { settings } = await readTenantSettings(prisma, tenant.id);
  settings.messagingApis = mergeMessagingApis(settings, incoming);
  const updated = await writeTenantSettings(prisma, tenant.id, settings);
  await writeAudit({
    tenantId: tenant.id,
    userId: req.user.id,
    action: 'platform.integrations.messaging.save',
    entityType: 'Tenant',
    entityId: tenant.id,
    meta: {
      whatsappEnabled: Boolean(settings.messagingApis?.whatsapp?.enabled),
      smsEnabled: Boolean(settings.messagingApis?.sms?.enabled),
    },
  });
  res.json({
    messagingApis: publicMessagingApis(updated.settings || {}),
    note: 'Messaging credentials saved. Secrets are not returned.',
  });
});

const saveClientSmtp = asyncHandler(async (req, res) => {
  await loadTenant(req.params.id);
  const host = String(req.body.host || '').trim();
  const user = String(req.body.user || '').trim();
  let pass = String(req.body.pass || '');
  if (!pass) {
    // Same mailbox: keep the saved password, so the sender name can be edited without retyping it.
    const saved = await readSecretJson(await loadTenantIntegration(req.params.id, 'email', 'smtp'));
    if (saved?.host === host && saved?.user === user) pass = saved.pass || '';
  }
  if (!host || !user || !pass) {
    res.status(400);
    throw new Error('SMTP host, user, and password are required');
  }
  const integration = await saveTenantIntegration(req.params.id, {
    type: 'email',
    provider: 'smtp',
    configMeta: {
      host,
      port: Number(req.body.port || 587),
      user,
      fromName: String(req.body.fromName || 'Tusion'),
      fromEmail: String(req.body.fromEmail || user),
    },
    secret: {
      host,
      port: Number(req.body.port || 587),
      user,
      pass,
      fromName: String(req.body.fromName || 'Tusion'),
      fromEmail: String(req.body.fromEmail || user),
    },
  });
  await writeAudit({
    tenantId: req.params.id,
    userId: req.user.id,
    action: 'platform.integrations.smtp.save',
    entityType: 'Integration',
    entityId: integration.id,
  });
  res.json({ integration });
});

const testClientSmtp = asyncHandler(async (req, res) => {
  const row = await loadTenantIntegration(req.params.id, 'email', 'smtp');
  const secret = await readSecretJson(row);
  if (!secret?.host) {
    res.status(400);
    throw new Error('Save SMTP settings first');
  }
  const transporter = nodemailer.createTransport({
    host: secret.host,
    port: Number(secret.port || 587),
    secure: Number(secret.port) === 465,
    auth: { user: secret.user, pass: secret.pass },
  });
  try {
    await transporter.verify();
    await markIntegrationTest(req.params.id, 'email', 'smtp', { ok: true });
    res.json({ ok: true });
  } catch {
    await markIntegrationTest(req.params.id, 'email', 'smtp', { ok: false, error: 'SMTP verification failed' });
    res.status(400);
    throw new Error('SMTP verification failed');
  }
});

const disconnectClientSmtp = asyncHandler(async (req, res) => {
  const integration = await disconnectTenantIntegration(req.params.id, 'email', 'smtp');
  await audit(req, 'smtp.disconnect');
  res.json({ integration });
});

const saveClientGemini = asyncHandler(async (req, res) => {
  await loadTenant(req.params.id);
  const apiKey = String(req.body.apiKey || '').trim();
  if (!apiKey) {
    res.status(400);
    throw new Error('Gemini API key is required');
  }
  const integration = await saveTenantIntegration(req.params.id, {
    type: 'ai',
    provider: 'gemini',
    configMeta: { model: String(req.body.model || 'gemini-3.6-flash') },
    secret: { apiKey },
  });
  await writeAudit({
    tenantId: req.params.id,
    userId: req.user.id,
    action: 'platform.integrations.gemini.save',
    entityType: 'Integration',
    entityId: integration.id,
  });
  res.json({ integration });
});

const testClientGemini = asyncHandler(async (req, res) => {
  const row = await loadTenantIntegration(req.params.id, 'ai', 'gemini');
  const secret = await readSecretJson(row);
  const apiKey = secret?.apiKey || '';
  if (!apiKey) {
    res.status(400);
    throw new Error('Save a Gemini API key first');
  }
  const model = row?.configMeta?.model || process.env.GEMINI_MODEL || 'gemini-3.6-flash';
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}?key=${encodeURIComponent(apiKey)}`
  );
  if (!response.ok) {
    await markIntegrationTest(req.params.id, 'ai', 'gemini', { ok: false, error: 'Gemini key validation failed' });
    res.status(400);
    throw new Error('Gemini key validation failed');
  }
  await markIntegrationTest(req.params.id, 'ai', 'gemini', { ok: true });
  res.json({ ok: true });
});

const disconnectClientGemini = asyncHandler(async (req, res) => {
  const integration = await disconnectTenantIntegration(req.params.id, 'ai', 'gemini');
  await audit(req, 'gemini.disconnect');
  res.json({ integration });
});

/** Where parents pay this client's fees by UPI. GST details stay with the client. */
const saveClientFeeAccount = asyncHandler(async (req, res) => {
  const tenant = await loadTenant(req.params.id);
  const upiId = sanitizeVpa(req.body.upiId);
  if (upiId && !/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/.test(upiId)) throw badRequest('Enter a valid UPI ID, such as centre@bank');
  const payeeName = String(req.body.payeeName || tenant.name || 'Centre').trim().slice(0, 50);
  const { settings } = await readTenantSettings(prisma, tenant.id);
  const { upiVpa: _old, ...rest } = settings.feeCollection || {};
  settings.feeCollection = { ...rest, upiId, payeeName };
  await writeTenantSettings(prisma, tenant.id, settings);
  await audit(req, 'payment.save', { upiId });
  res.json({ feeCollection: { upiId, payeeName } });
});

function gatewayProvider(value) {
  const provider = String(value || '').toLowerCase();
  if (!['razorpay', 'cashfree'].includes(provider)) throw badRequest('Provider must be razorpay or cashfree');
  return provider;
}

const saveClientGateway = asyncHandler(async (req, res) => {
  await loadTenant(req.params.id);
  const provider = gatewayProvider(req.body.provider);
  const saved = (await readSecretJson(await loadTenantIntegration(req.params.id, 'payment', provider))) || {};
  const keyId = String(req.body.keyId || '').trim();
  if (!keyId) throw badRequest('Key ID is required');
  if (provider === 'razorpay' && !/^rzp_(test|live)_\w+$/.test(keyId)) {
    throw badRequest('A Razorpay key ID starts with rzp_test_ or rzp_live_');
  }
  // Blank secrets keep the saved ones, but never across two different accounts.
  const sameAccount = saved.keyId === keyId;
  const keySecret = String(req.body.keySecret || '').trim() || (sameAccount ? saved.keySecret : '');
  const webhookSecret = String(req.body.webhookSecret || '').trim() || (sameAccount ? saved.webhookSecret || '' : '');
  if (!keySecret) throw badRequest('Key secret is required');

  let mode = req.body.mode === 'production' ? 'production' : 'sandbox';
  if (provider === 'razorpay') mode = keyId.startsWith('rzp_live_') ? 'production' : 'sandbox';
  const integration = await saveTenantIntegration(req.params.id, {
    type: 'payment',
    provider,
    configMeta: { keyId, mode, hasWebhookSecret: Boolean(webhookSecret) },
    secret: { keyId, keySecret, webhookSecret, mode },
  });
  await audit(req, `${provider}.save`, { mode });
  res.json({ integration });
});

const testClientGateway = asyncHandler(async (req, res) => {
  const provider = gatewayProvider(req.body.provider);
  const secret = await readSecretJson(await loadTenantIntegration(req.params.id, 'payment', provider));
  if (!secret?.keySecret) throw badRequest('Save the gateway keys first');
  const ok = await verifyGatewayKeys(provider, secret).catch(() => false);
  const error = ok ? '' : 'The gateway did not accept these keys';
  await markIntegrationTest(req.params.id, 'payment', provider, { ok, error });
  if (!ok) throw badRequest(error);
  res.json({ ok: true });
});

const disconnectClientGateway = asyncHandler(async (req, res) => {
  const provider = gatewayProvider(req.body.provider);
  const integration = await disconnectTenantIntegration(req.params.id, 'payment', provider);
  await audit(req, `${provider}.disconnect`);
  res.json({ integration });
});

const saveClientWebhook = asyncHandler(async (req, res) => {
  const tenant = await loadTenant(req.params.id);
  const webhookUrl = String(req.body.webhookUrl || '').trim();
  const webhooksEnabled = req.body.webhooksEnabled === true;
  if (webhookUrl && !/^https:\/\/[^\s/]+/.test(webhookUrl)) throw badRequest('The webhook URL must start with https://');
  if (webhooksEnabled && !webhookUrl) throw badRequest('Enter a webhook URL first');
  const { settings } = await readTenantSettings(prisma, tenant.id);
  settings.api = { ...(settings.api || {}), webhookUrl, webhooksEnabled };
  await writeTenantSettings(prisma, tenant.id, settings);
  await audit(req, 'webhook.save', { webhooksEnabled });
  res.json({ webhook: { webhookUrl, webhooksEnabled } });
});

const saveClientWorkspace = asyncHandler(async (req, res) => {
  const tenant = await loadTenant(req.params.id);
  const { customDomain, storage } = req.body;
  const { settings } = await readTenantSettings(prisma, tenant.id);
  if (customDomain && typeof customDomain === 'object') {
    const current = { ...DEFAULT_CUSTOM_DOMAIN, ...(settings.customDomain || {}) };
    const domain = customDomain.domain != null ? String(customDomain.domain).trim().toLowerCase() : current.domain;
    const wanted = customDomain.status || (domain === current.domain ? current.status : 'pending_dns');
    if (!DOMAIN_STATUSES.includes(wanted)) throw badRequest('Unknown domain status');
    settings.customDomain = {
      domain,
      status: domain ? wanted : 'not_configured',
      parentPortalPath: String(customDomain.parentPortalPath ?? current.parentPortalPath).trim() || '/parent',
    };
  }
  if (storage?.provider) {
    settings.storage = { ...DEFAULT_STORAGE, ...(settings.storage || {}), provider: String(storage.provider).trim() };
  }
  const updated = await writeTenantSettings(prisma, tenant.id, settings);
  await audit(req, 'workspace.save');
  res.json({ workspace: publicConfig(updated, []).workspace });
});

module.exports = {
  saveClientFeeAccount,
  saveClientGateway,
  testClientGateway,
  disconnectClientGateway,
  saveClientWebhook,
  saveClientWorkspace,
  getClientIntegrations,
  saveClientMessaging,
  saveClientSmtp,
  testClientSmtp,
  disconnectClientSmtp,
  saveClientGemini,
  testClientGemini,
  disconnectClientGemini,
};
