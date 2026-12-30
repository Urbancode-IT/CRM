const crypto = require('crypto');
const { masterPrisma: prisma } = require('../config/db');
const { toApi, toApiList } = require('../utils/toApi');
const { publicTenant } = require('../utils/publicSettings');
const { periodEnd } = require('./billingController');
const asyncHandler = require('../utils/asyncHandler');
const { writeAudit } = require('../utils/audit');
const { hashPassword } = require('../utils/password');
const { createTenantForOwner } = require('../services/tenantBootstrap');
const { applyPlanModulesToTenant } = require('../services/platformBootstrap');
const { encryptSecret } = require('../secrets/secretStore');
const {
  testTenantConnection,
  disconnectTenant,
  initializeDedicatedSchema,
  verifyDedicatedRouting,
  tenantHasSharedCrmRows,
  sharedCrmCounts,
  probeDedicatedHealth,
  getTenantPrisma,
} = require('../integrations/database/databaseManager');
const { parsePostgresUrl, maskDatabaseName } = require('../integrations/database/postgresAdapter');
const emailService = require('../services/emailService');

function clientBase() {
  return (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
}

const CLIENT_STATUSES = ['active', 'suspended', 'cancelled'];

function paidPeriod(cycle) {
  const billingCycle = cycle === 'yearly' ? 'yearly' : 'monthly';
  return {
    billingCycle,
    currentPeriodStart: new Date(),
    currentPeriodEnd: periodEnd(billingCycle),
  };
}

function onboardingStatus(tenant, membershipStatus) {
  if (tenant.status === 'suspended') return 'Suspended';
  if (tenant.status === 'cancelled') return 'Suspended';
  const sub = tenant.subscription?.status;
  if (['expired', 'cancelled', 'past_due'].includes(sub)) return 'Expired';
  if (membershipStatus === 'invited') return 'Invited';
  const dbStatus = tenant.databaseConnection?.status;
  if (!dbStatus || ['not_configured', 'disconnected', 'configured'].includes(dbStatus)) {
    return 'Database Not Connected';
  }
  if (dbStatus === 'error') return 'Database Not Connected';
  const integrations = tenant.integrations || [];
  const emailReady = integrations.some((row) => row.type === 'email' && ['configured', 'connected'].includes(row.status));
  if (!emailReady) return 'Integration Pending';
  if (tenant.status !== 'active') return 'Pending';
  if (dbStatus === 'connected' && ['active', 'trialing'].includes(sub || 'active')) return 'Active';
  return 'Ready for Activation';
}

function connectionStatusLabel(row, tenantStatus) {
  if (tenantStatus === 'suspended') return 'Suspended';
  if (!row || row.status === 'not_configured') return 'Not Configured';
  if (row.status === 'disconnected' && row.routingVerifiedAt) return 'Connection Failed';
  if (row.status === 'disconnected') return 'Not Configured';
  if (row.status === 'error' || row.status === 'connection_failed') return 'Connection Failed';
  if (row.status === 'connected') return 'Active';
  if (row.migrationStatus === 'schema_ready' || row.status === 'schema_ready') return 'Ready for Activation';
  if (row.lastSuccessAt) return 'Schema Pending';
  if (row.status === 'configured') return 'Connected';
  return 'Not Configured';
}

function publicConnection(row, tenantStatus) {
  if (!row) {
    return {
      status: 'not_configured',
      statusLabel: tenantStatus === 'suspended' ? 'Suspended' : 'Not Configured',
      provider: 'PostgreSQL',
      hasSecret: false,
    };
  }
  return {
    id: row.id,
    tenantId: row.tenantId,
    provider: !row.provider || row.provider === 'postgresql' ? 'PostgreSQL' : row.provider,
    host: row.host,
    port: row.port,
    databaseName: maskDatabaseName(row.databaseName),
    username: row.username,
    sslMode: row.sslMode,
    status: row.status,
    statusLabel: connectionStatusLabel(row, tenantStatus),
    lastSuccessAt: row.lastSuccessAt,
    lastTestedAt: row.lastTestedAt,
    lastError: row.lastError,
    schemaVersion: row.schemaVersion || '',
    migrationStatus: row.migrationStatus || 'not_initialized',
    routingVerifiedAt: row.routingVerifiedAt,
    hasSecret: Boolean(row.secretRefId),
  };
}

function resolveDatabaseInput(body) {
  if (body.connectionUrl || body.databaseUrl || body.url) {
    return parsePostgresUrl(body.connectionUrl || body.databaseUrl || body.url);
  }
  const host = String(body.host || '').trim();
  const databaseName = String(body.databaseName || '').trim();
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  if (!host || !databaseName || !username || !password) {
    const err = new Error('Paste a PostgreSQL connection URL');
    err.statusCode = 400;
    throw err;
  }
  return parsePostgresUrl(
    `postgresql://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${host}:${Number(body.port || 5432)}/${encodeURIComponent(databaseName)}?sslmode=${encodeURIComponent(body.sslMode || 'prefer')}`
  );
}

const overview = asyncHandler(async (req, res) => {
  const now = new Date();
  const [
    tenants,
    activeTenants,
    suspendedTenants,
    subscriptions,
    paidInvoices,
    pendingInvoices,
    modules,
    failedIntegrations,
    dbFailures,
  ] = await Promise.all([
    prisma.tenant.count(),
    prisma.tenant.count({ where: { status: 'active' } }),
    prisma.tenant.count({ where: { status: 'suspended' } }),
    prisma.subscription.findMany({ include: { plan: true } }),
    prisma.invoice.aggregate({ where: { status: 'paid' }, _sum: { amount: true }, _count: { _all: true } }),
    prisma.invoice.aggregate({
      where: { status: { in: ['pending', 'open', 'due'] } },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.tenantModule.count({ where: { enabled: true } }),
    prisma.integration.count({ where: { status: { in: ['error', 'failed'] } } }),
    prisma.databaseConnectionMetadata.count({ where: { status: { in: ['error', 'failed'] } } }),
  ]);

  const byPlan = {};
  const byStatus = {};
  let trialClients = 0;
  let expired = 0;
  let mrr = 0;
  for (const sub of subscriptions) {
    const code = sub.plan?.code || 'unknown';
    byPlan[code] = (byPlan[code] || 0) + 1;
    byStatus[sub.status] = (byStatus[sub.status] || 0) + 1;
    if (sub.status === 'trialing') trialClients += 1;
    if (['expired', 'cancelled', 'past_due'].includes(sub.status)) expired += 1;
    if (sub.status === 'active' && sub.billingCycle === 'monthly') mrr += Number(sub.plan?.priceMonthly || 0);
    if (sub.status === 'active' && sub.billingCycle === 'yearly') mrr += Number(sub.plan?.priceYearly || 0) / 12;
  }

  res.json({
    totalClients: tenants,
    activeClients: activeTenants,
    inactiveClients: tenants - activeTenants,
    suspendedClients: suspendedTenants,
    trialClients,
    expiredSubscriptions: expired,
    byPlan,
    byStatus,
    monthlyRecurringRevenue: Math.round(mrr),
    paidInvoiceCount: paidInvoices._count?._all || 0,
    revenue: paidInvoices._sum?.amount || 0,
    pendingInvoiceCount: pendingInvoices._count?._all || 0,
    enabledModules: modules,
    failedIntegrations,
    databaseConnectionFailures: dbFailures,
    generatedAt: now.toISOString(),
  });
});

const listClients = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const status = String(req.query.status || '').trim();
  const tenants = await prisma.tenant.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: 'desc' },
    include: {
      owner: true,
      subscription: { include: { plan: true } },
      databaseConnection: true,
      integrations: true,
    },
  });

  const rows = [];
  for (const tenant of tenants) {
    const members = await prisma.membership.count({ where: { tenantId: tenant.id, status: 'active' } });
    const ownerMembership = await prisma.membership.findFirst({
      where: { tenantId: tenant.id, role: 'owner' },
      select: { status: true },
    });
    const item = {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      businessCategory: tenant.businessCategory,
      status: tenant.status,
      onboardingStatus: onboardingStatus(tenant, ownerMembership?.status),
      trialEndsAt: tenant.trialEndsAt,
      createdAt: tenant.createdAt,
      members,
      owner: tenant.owner,
      subscription: toApi(tenant.subscription),
      database: publicConnection(tenant.databaseConnection, tenant.status),
      integrations: (tenant.integrations || []).map((row) => ({
        id: row.id,
        type: row.type,
        provider: row.provider,
        status: row.status,
        lastTestedAt: row.lastTestedAt,
        lastError: row.lastError,
      })),
    };
    const hay = [item.name, item.slug, item.owner?.email, item.subscription?.plan?.name]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!q || hay.includes(q)) rows.push(item);
  }
  res.json({ clients: rows });
});

const getClient = asyncHandler(async (req, res) => {
  const tenant = await prisma.tenant.findUnique({
    where: { id: req.params.id },
    include: {
      owner: true,
      subscription: { include: { plan: true } },
      tenantModules: { include: { module: true } },
      databaseConnection: true,
      integrations: true,
      invoices: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  });
  if (!tenant) {
    res.status(404);
    throw new Error('Client not found');
  }
  const usage = await prisma.usageRecord.findMany({
    where: { tenantId: tenant.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  const logs = await prisma.auditLog.findMany({
    where: { tenantId: tenant.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json({
    client: {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      status: tenant.status,
      businessCategory: tenant.businessCategory,
      owner: tenant.owner,
      subscription: toApi(tenant.subscription),
      modules: tenant.tenantModules.map((row) => ({
        key: row.module.key,
        name: row.module.name,
        enabled: row.enabled,
        source: row.source,
      })),
      database: publicConnection(tenant.databaseConnection, tenant.status),
      sharedRecordCounts: await sharedCrmCounts(tenant.id),
      integrations: tenant.integrations.map((row) => ({
        id: row.id,
        type: row.type,
        provider: row.provider,
        status: row.status,
        lastTestedAt: row.lastTestedAt,
        lastError: row.lastError,
      })),
      invoices: toApiList(tenant.invoices),
      usage: toApiList(usage),
      auditLogs: toApiList(logs),
    },
  });
});

const createClient = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const ownerName = String(req.body.ownerName || '').trim();
  const ownerEmail = String(req.body.ownerEmail || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const address = String(req.body.address || '').trim();
  const businessCategory = String(req.body.businessType || req.body.businessCategory || 'tuition');
  const planCode = String(req.body.planCode || 'trial');

  if (!name || !ownerName || !ownerEmail) {
    res.status(400);
    throw new Error('Institute name, owner name, and owner email are required');
  }

  const plan = await prisma.plan.findFirst({ where: { code: planCode, isActive: true } });
  if (!plan) {
    res.status(400);
    throw new Error('Invalid plan');
  }

  let user = await prisma.user.findUnique({ where: { email: ownerEmail } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        name: ownerName,
        email: ownerEmail,
        mobile: phone,
        password: await hashPassword(crypto.randomBytes(18).toString('hex')),
        role: 'tutor',
        instituteName: name,
        onboardingCompleted: false,
      },
    });
  }

  const { tenant } = await createTenantForOwner({
    user,
    name,
    businessCategory,
  });

  if (plan.code !== 'trial') {
    await prisma.subscription.update({
      where: { tenantId: tenant.id },
      data: { planId: plan.id, status: 'active', ...paidPeriod(req.body.billingCycle) },
    });
  }
  await applyPlanModulesToTenant(tenant.id, plan.id, { keepOverrides: false });
  if (plan.code !== 'trial') {
    await prisma.tenant.update({ where: { id: tenant.id }, data: { status: 'active' } });
  }

  if (Array.isArray(req.body.moduleKeys) && req.body.moduleKeys.length) {
    const modules = await prisma.platformModule.findMany({
      where: { key: { in: req.body.moduleKeys.map(String) } },
    });
    for (const mod of modules) {
      await prisma.tenantModule.upsert({
        where: { tenantId_moduleId: { tenantId: tenant.id, moduleId: mod.id } },
        update: { enabled: true, source: 'override' },
        create: { tenantId: tenant.id, moduleId: mod.id, enabled: true, source: 'override' },
      });
    }
  }

  await prisma.tenantOwner.upsert({
    where: { tenantId: tenant.id },
    update: { name: ownerName, email: ownerEmail, phone, address },
    create: { tenantId: tenant.id, name: ownerName, email: ownerEmail, phone, address },
  });

  const inviteToken = crypto.randomBytes(24).toString('hex');
  const membership = await prisma.membership.findFirst({
    where: { tenantId: tenant.id, userId: user.id },
  });
  if (membership) {
    await prisma.membership.update({
      where: { id: membership.id },
      data: {
        status: 'invited',
        invitedEmail: ownerEmail,
        inviteToken,
        inviteExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        role: 'owner',
      },
    });
  }

  const acceptUrl = `${clientBase()}/invite/${inviteToken}`;
  await emailService.sendInviteEmail(ownerEmail, {
    inviterName: 'UrbanCode',
    workspaceName: tenant.name,
    role: 'owner',
    acceptUrl,
  });

  await writeAudit({
    tenantId: tenant.id,
    userId: req.user.id,
    action: 'platform.client.create',
    entityType: 'Tenant',
    entityId: tenant.id,
    meta: { planCode: plan.code },
  });

  res.status(201).json({
    client: { id: tenant.id, name: tenant.name, slug: tenant.slug },
    invitationSent: true,
  });
});

const updateClient = asyncHandler(async (req, res) => {
  const tenant = await prisma.tenant.findUnique({ where: { id: req.params.id } });
  if (!tenant) {
    res.status(404);
    throw new Error('Client not found');
  }
  const data = {};
  if (req.body.name) data.name = String(req.body.name).trim();
  if (req.body.businessCategory) data.businessCategory = String(req.body.businessCategory);
  if (req.body.status) {
    data.status = String(req.body.status);
    if (!CLIENT_STATUSES.includes(data.status)) {
      res.status(400);
      throw new Error('Invalid status');
    }
  }
  const updated = Object.keys(data).length
    ? await prisma.tenant.update({ where: { id: tenant.id }, data })
    : tenant;

  if (req.body.owner) {
    await prisma.tenantOwner.upsert({
      where: { tenantId: tenant.id },
      update: {
        name: req.body.owner.name,
        email: req.body.owner.email,
        phone: req.body.owner.phone || '',
        address: req.body.owner.address || '',
      },
      create: {
        tenantId: tenant.id,
        name: req.body.owner.name || tenant.name,
        email: req.body.owner.email || '',
        phone: req.body.owner.phone || '',
        address: req.body.owner.address || '',
      },
    });
  }

  res.json({ client: publicTenant(updated) });
});

const setClientStatus = asyncHandler(async (req, res) => {
  const status = String(req.body.status || '');
  if (!CLIENT_STATUSES.includes(status)) {
    res.status(400);
    throw new Error('Invalid status');
  }
  const tenant = await prisma.tenant.update({
    where: { id: req.params.id },
    data: { status },
  });
  await writeAudit({
    tenantId: tenant.id,
    userId: req.user.id,
    action: `platform.client.${status}`,
    entityType: 'Tenant',
    entityId: tenant.id,
  });
  res.json({ client: publicTenant(tenant) });
});

const assignPlan = asyncHandler(async (req, res) => {
  const plan = await prisma.plan.findFirst({
    where: { code: String(req.body.planCode || ''), isActive: true },
  });
  if (!plan) {
    res.status(400);
    throw new Error('Invalid plan');
  }
  const isTrial = plan.code === 'trial';
  const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const period = isTrial
    ? { billingCycle: 'monthly', currentPeriodStart: new Date(), currentPeriodEnd: trialEndsAt }
    : paidPeriod(req.body.billingCycle);
  // The trial check reads trialEndsAt from the tenant, so both rows move together.
  if (isTrial) await prisma.tenant.update({ where: { id: req.params.id }, data: { trialEndsAt } });
  const sub = await prisma.subscription.update({
    where: { tenantId: req.params.id },
    data: {
      planId: plan.id,
      status: isTrial ? 'trialing' : 'active',
      ...period,
      cancelAtPeriodEnd: false,
    },
    include: { plan: true },
  });
  await applyPlanModulesToTenant(req.params.id, plan.id, { keepOverrides: false });
  await writeAudit({
    tenantId: req.params.id,
    userId: req.user.id,
    action: 'platform.client.plan',
    entityType: 'Subscription',
    entityId: sub.id,
    meta: { planCode: plan.code },
  });
  res.json({ subscription: toApi(sub) });
});

const updateSubscription = asyncHandler(async (req, res) => {
  const status = String(req.body.status || '');
  if (!['active', 'trialing', 'past_due', 'expired', 'cancelled', 'suspended'].includes(status)) {
    res.status(400);
    throw new Error('Invalid subscription status');
  }
  const { billingCycle } = req.body;
  const currentPeriodEnd = req.body.currentPeriodEnd ? new Date(req.body.currentPeriodEnd) : undefined;
  if (currentPeriodEnd && Number.isNaN(currentPeriodEnd.getTime())) {
    res.status(400);
    throw new Error('Invalid period end date');
  }
  const existing = await prisma.subscription.findUnique({ where: { tenantId: req.params.id } });
  if (!existing) {
    res.status(404);
    throw new Error('Subscription not found');
  }
  // Reactivating a lapsed subscription without a date starts a new period; otherwise it would lapse again at once.
  const cycle = ['monthly', 'yearly'].includes(billingCycle) ? billingCycle : existing.billingCycle;
  const lapsed = !existing.currentPeriodEnd || existing.currentPeriodEnd < new Date();
  const restart = status === 'active' && !currentPeriodEnd && lapsed ? paidPeriod(cycle) : {};
  const sub = await prisma.subscription.update({
    where: { tenantId: req.params.id },
    data: {
      status,
      billingCycle: cycle,
      currentPeriodEnd,
      ...restart,
      ...(status === 'active' ? { cancelAtPeriodEnd: false } : {}),
    },
    include: { plan: true },
  });
  await writeAudit({
    tenantId: req.params.id,
    userId: req.user.id,
    action: 'platform.subscription.update',
    entityType: 'Subscription',
    entityId: sub.id,
    meta: { status },
  });
  res.json({
    subscription: toApi(sub),
    note: 'Subscription changes never delete client CRM data.',
  });
});

const setClientModules = asyncHandler(async (req, res) => {
  const keys = Array.isArray(req.body.moduleKeys) ? req.body.moduleKeys.map(String) : [];
  const modules = await prisma.platformModule.findMany();
  for (const mod of modules) {
    const enabled = keys.includes(mod.key);
    await prisma.tenantModule.upsert({
      where: { tenantId_moduleId: { tenantId: req.params.id, moduleId: mod.id } },
      update: { enabled, source: 'override' },
      create: { tenantId: req.params.id, moduleId: mod.id, enabled, source: 'override' },
    });
  }
  await writeAudit({
    tenantId: req.params.id,
    userId: req.user.id,
    action: 'platform.client.modules',
    entityType: 'Tenant',
    entityId: req.params.id,
    meta: { modules: keys },
  });
  res.json({ ok: true });
});

const listPlans = asyncHandler(async (_req, res) => {
  const plans = await prisma.plan.findMany({
    orderBy: { sortOrder: 'asc' },
    include: { planModules: { include: { module: true } } },
  });
  res.json({
    plans: plans.map((plan) => ({
      ...toApi(plan),
      modules: plan.planModules.map((row) => row.module.key),
    })),
  });
});

const createPlan = asyncHandler(async (req, res) => {
  const code = String(req.body.code || '').trim().toLowerCase();
  if (!code || !req.body.name) {
    res.status(400);
    throw new Error('Plan code and name are required');
  }
  const plan = await prisma.plan.create({
    data: {
      code,
      name: String(req.body.name),
      description: String(req.body.description || ''),
      priceMonthly: Number(req.body.priceMonthly || 0),
      priceYearly: Number(req.body.priceYearly || 0),
      limits: req.body.limits || {},
      features: Array.isArray(req.body.features) ? req.body.features : [],
      isActive: req.body.isActive !== false,
      sortOrder: Number(req.body.sortOrder || 10),
    },
  });
  res.status(201).json({ plan: toApi(plan) });
});

const updatePlan = asyncHandler(async (req, res) => {
  const data = {};
  for (const key of ['name', 'description', 'currency']) {
    if (req.body[key] != null) data[key] = req.body[key];
  }
  for (const key of ['priceMonthly', 'priceYearly', 'sortOrder']) {
    if (req.body[key] != null) data[key] = Number(req.body[key]);
  }
  if (req.body.limits) data.limits = req.body.limits;
  if (req.body.features) data.features = req.body.features;
  if (req.body.isActive != null) data.isActive = Boolean(req.body.isActive);
  const plan = await prisma.plan.update({ where: { id: req.params.id }, data });
  await writeAudit({
    userId: req.user.id,
    action: 'platform.plan.update',
    entityType: 'Plan',
    entityId: plan.id,
  });
  res.json({ plan: toApi(plan) });
});

const setPlanModules = asyncHandler(async (req, res) => {
  const keys = Array.isArray(req.body.moduleKeys) ? req.body.moduleKeys.map(String) : [];
  const modules = await prisma.platformModule.findMany({ where: { key: { in: keys } } });
  await prisma.planModule.deleteMany({ where: { planId: req.params.id } });
  if (modules.length) {
    await prisma.planModule.createMany({
      data: modules.map((mod) => ({ planId: req.params.id, moduleId: mod.id })),
    });
  }
  await writeAudit({
    userId: req.user.id,
    action: 'platform.plan.modules',
    entityType: 'Plan',
    entityId: req.params.id,
    meta: { modules: modules.map((m) => m.key) },
  });
  res.json({ ok: true, modules: modules.map((m) => m.key) });
});

const listModules = asyncHandler(async (_req, res) => {
  const modules = await prisma.platformModule.findMany({ orderBy: { sortOrder: 'asc' } });
  res.json({ modules: toApiList(modules) });
});

const updateModule = asyncHandler(async (req, res) => {
  const data = {};
  for (const key of ['name', 'description', 'icon', 'route']) {
    if (req.body[key] != null) data[key] = req.body[key];
  }
  if (req.body.isActive != null) data.isActive = Boolean(req.body.isActive);
  if (req.body.isAvailable != null) data.isAvailable = Boolean(req.body.isAvailable);
  const module = await prisma.platformModule.update({ where: { id: req.params.id }, data });
  res.json({ module: toApi(module) });
});

const listSubscriptions = asyncHandler(async (_req, res) => {
  const rows = await prisma.subscription.findMany({
    include: { plan: true, tenant: { select: { id: true, name: true, slug: true, status: true } } },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({ subscriptions: toApiList(rows) });
});

const listInvoices = asyncHandler(async (_req, res) => {
  const invoices = await prisma.invoice.findMany({
    include: { tenant: { select: { id: true, name: true, slug: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json({ invoices: toApiList(invoices) });
});

const listUsage = asyncHandler(async (_req, res) => {
  const usage = await prisma.usageRecord.findMany({
    include: { tenant: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json({ usage: toApiList(usage) });
});

const listIntegrations = asyncHandler(async (_req, res) => {
  const rows = await prisma.integration.findMany({
    include: { tenant: { select: { id: true, name: true } } },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({
    integrations: rows.map((row) => ({
      id: row.id,
      tenant: row.tenant,
      type: row.type,
      provider: row.provider,
      status: row.status,
      lastTestedAt: row.lastTestedAt,
      lastError: row.lastError,
    })),
  });
});

const listDatabases = asyncHandler(async (_req, res) => {
  const rows = await prisma.databaseConnectionMetadata.findMany({
    include: { tenant: { select: { id: true, name: true, slug: true } } },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({
    databases: rows.map((row) => ({
      ...publicConnection(row, row.tenant?.status),
      tenant: row.tenant,
    })),
  });
});

const saveDatabase = asyncHandler(async (req, res) => {
  const tenantId = req.params.id;
  const parsed = resolveDatabaseInput(req.body);
  const test = await testTenantConnection({ url: parsed.url });

  const secret = await prisma.secretReference.create({
    data: { kind: 'database_url', ciphertext: encryptSecret(JSON.stringify({ url: parsed.url })) },
  });

  const existing = await prisma.databaseConnectionMetadata.findUnique({ where: { tenantId } });
  const data = {
    provider: 'postgresql',
    host: parsed.host,
    port: parsed.port,
    databaseName: parsed.databaseName,
    username: parsed.username,
    sslMode: parsed.sslMode,
    status: existing?.status === 'connected' ? 'connected' : 'configured',
    lastSuccessAt: new Date(),
    lastTestedAt: new Date(),
    lastError: '',
    migrationStatus: existing?.migrationStatus === 'schema_ready' ? existing.migrationStatus : 'not_initialized',
    secretRefId: secret.id,
  };
  const row = existing
    ? await prisma.databaseConnectionMetadata.update({ where: { tenantId }, data })
    : await prisma.databaseConnectionMetadata.create({ data: { tenantId, ...data } });

  await disconnectTenant(tenantId);
  if (existing?.secretRefId && existing.secretRefId !== secret.id) {
    await prisma.secretReference.delete({ where: { id: existing.secretRefId } }).catch(() => {});
  }
  await prisma.secretReference.update({
    where: { id: secret.id },
    data: { rotatedAt: existing ? new Date() : null },
  });
  await writeAudit({
    tenantId,
    userId: req.user.id,
    action: existing ? 'platform.database.rotate' : 'platform.database.save',
    entityType: 'DatabaseConnectionMetadata',
    entityId: row.id,
  });
  res.json({
    database: publicConnection(row),
    traffic: row.status === 'connected' ? 'dedicated' : 'shared',
    test: { ok: true, canCreateSchema: test.canCreateSchema, sslMode: test.sslMode },
    note: 'Connection URL stored encrypted. The original URL is not returned.',
  });
});

const testDatabase = asyncHandler(async (req, res) => {
  try {
    const parsed = resolveDatabaseInput(req.body);
    const test = await testTenantConnection({ url: parsed.url });
    if (req.params.id) {
      await prisma.databaseConnectionMetadata.updateMany({
        where: { tenantId: req.params.id },
        data: { lastTestedAt: new Date(), lastError: '' },
      });
    }
    res.json({
      ok: true,
      databaseName: maskDatabaseName(test.databaseName || parsed.databaseName),
      canCreateSchema: test.canCreateSchema,
      sslMode: test.sslMode,
    });
  } catch (err) {
    if (req.params.id) {
      const safe =
        err.statusCode && err.statusCode < 500 && err.message
          ? String(err.message).slice(0, 180)
          : 'Connection test failed';
      await prisma.databaseConnectionMetadata.updateMany({
        where: { tenantId: req.params.id },
        data: {
          lastTestedAt: new Date(),
          lastError: /postgres(ql)?:\/\//i.test(safe) ? 'Connection test failed' : safe,
        },
      });
    }
    throw err;
  }
});

const initializeDatabase = asyncHandler(async (req, res) => {
  const tenantId = req.params.id;
  const result = await initializeDedicatedSchema(tenantId);
  const row = await prisma.databaseConnectionMetadata.update({
    where: { tenantId },
    data: {
      status: 'schema_ready',
      schemaVersion: result.schemaVersion,
      migrationStatus: 'schema_ready',
      lastSuccessAt: new Date(),
      lastError: '',
    },
  });
  await writeAudit({
    tenantId,
    userId: req.user.id,
    action: 'platform.database.initialize',
    entityType: 'DatabaseConnectionMetadata',
    entityId: row.id,
  });
  res.json({
    database: publicConnection(row),
    schema: result,
    note: 'Schema initialized. CRM traffic is not switched until activation.',
  });
});

const migrateDatabase = asyncHandler(async (req, res) => {
  const tenantId = req.params.id;
  const counts = await sharedCrmCounts(tenantId);
  if (req.body.execute === true) {
    res.status(403);
    throw new Error('Live client data migration requires explicit approval. Dry-run counts are returned only.');
  }
  res.json({
    mode: 'dry-run',
    tenantId,
    counts,
    sharedRowsWillBeKept: true,
    trafficSwitch: false,
    note: 'Existing shared records were not modified. Migration execute is blocked until approval.',
  });
});

const disconnectDatabase = asyncHandler(async (req, res) => {
  await disconnectTenant(req.params.id);
  const row = await prisma.databaseConnectionMetadata.update({
    where: { tenantId: req.params.id },
    data: { status: 'disconnected' },
  });
  await writeAudit({
    tenantId: req.params.id,
    userId: req.user.id,
    action: 'platform.database.disconnect',
    entityType: 'DatabaseConnectionMetadata',
    entityId: row.id,
  });
  res.json({ database: publicConnection(row) });
});

const activateDatabase = asyncHandler(async (req, res) => {
  if (req.body.confirmCutover !== true) {
    res.status(400);
    throw new Error('Set confirmCutover to true after schema initialization');
  }
  const tenantId = req.params.id;
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { subscription: true, tenantModules: true, databaseConnection: true },
  });
  if (!tenant) {
    res.status(404);
    throw new Error('Client not found');
  }
  if (!tenant.subscription || !['active', 'trialing'].includes(tenant.subscription.status)) {
    res.status(409);
    throw new Error('A valid subscription is required before database activation');
  }
  if (!tenant.tenantModules.some((row) => row.enabled)) {
    res.status(409);
    throw new Error('Required modules must be assigned before database activation');
  }
  const meta = tenant.databaseConnection;
  if (!meta?.secretRefId) {
    res.status(409);
    throw new Error('Database URL is not configured');
  }
  if (meta.migrationStatus !== 'schema_ready' && meta.status !== 'schema_ready') {
    res.status(409);
    throw new Error('Initialize the tenant database schema before activation');
  }
  if (await tenantHasSharedCrmRows(tenantId)) {
    res.status(409);
    throw new Error(
      'This client still has shared student or fee records. Complete an approved migration before activating an empty dedicated database.'
    );
  }

  await prisma.databaseConnectionMetadata.update({
    where: { tenantId },
    data: { status: 'connected', lastError: '' },
  });
  try {
    await verifyDedicatedRouting(tenantId);
    const resolved = await getTenantPrisma(tenantId);
    if (!resolved.dedicated) {
      throw new Error('Tenant database routing verification failed');
    }
  } catch (err) {
    await prisma.databaseConnectionMetadata.update({
      where: { tenantId },
      data: { status: 'error', lastError: 'Tenant database routing verification failed' },
    });
    throw err;
  }

  const row = await prisma.databaseConnectionMetadata.update({
    where: { tenantId },
    data: {
      status: 'connected',
      routingVerifiedAt: new Date(),
      lastSuccessAt: new Date(),
      lastError: '',
    },
  });
  await writeAudit({
    tenantId,
    userId: req.user.id,
    action: 'platform.database.activate',
    entityType: 'DatabaseConnectionMetadata',
    entityId: row.id,
  });
  res.json({ database: publicConnection(row), traffic: 'dedicated' });
});

const rotateDatabaseSecret = asyncHandler(async (req, res) => {
  req.body = { ...req.body };
  return saveDatabase(req, res);
});

const probeDatabases = asyncHandler(async (_req, res) => {
  const rows = await prisma.databaseConnectionMetadata.findMany({ select: { tenantId: true } });
  const results = [];
  for (const row of rows) {
    results.push(await probeDedicatedHealth(row.tenantId));
  }
  res.json({ results });
});

const listTickets = asyncHandler(async (_req, res) => {
  const tickets = await prisma.supportTicket.findMany({
    include: { tenant: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json({ tickets: toApiList(tickets) });
});

const createTicket = asyncHandler(async (req, res) => {
  const ticket = await prisma.supportTicket.create({
    data: {
      tenantId: req.body.tenantId || null,
      subject: String(req.body.subject || '').trim(),
      body: String(req.body.body || ''),
      priority: String(req.body.priority || 'normal'),
      createdById: req.user.id,
    },
  });
  res.status(201).json({ ticket: toApi(ticket) });
});

const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await prisma.supportTicket.update({
    where: { id: req.params.id },
    data: {
      status: req.body.status || undefined,
      priority: req.body.priority || undefined,
    },
  });
  res.json({ ticket: toApi(ticket) });
});

const listAudit = asyncHandler(async (req, res) => {
  const where = {};
  if (req.query.tenantId) where.tenantId = String(req.query.tenantId);
  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json({ logs: toApiList(logs) });
});

const listSettings = asyncHandler(async (_req, res) => {
  const settings = await prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
  res.json({ settings: toApiList(settings) });
});

const saveSetting = asyncHandler(async (req, res) => {
  const key = String(req.body.key || '').trim();
  if (!key) {
    res.status(400);
    throw new Error('Setting key is required');
  }
  const setting = await prisma.platformSetting.upsert({
    where: { key },
    update: { value: req.body.value ?? {} },
    create: { key, value: req.body.value ?? {} },
  });
  await writeAudit({
    userId: req.user.id,
    action: 'platform.settings.update',
    entityType: 'PlatformSetting',
    entityId: setting.id,
    meta: { key },
  });
  res.json({ setting: toApi(setting) });
});

const getEntitlementsForMe = asyncHandler(async (req, res) => {
  const { getEntitlements } = require('../entitlements/entitlementService');
  if (!req.tenantId) {
    res.status(400);
    throw new Error('Workspace context required');
  }
  res.json(await getEntitlements(req.tenantId));
});

module.exports = {
  overview,
  listClients,
  getClient,
  createClient,
  updateClient,
  setClientStatus,
  assignPlan,
  setClientModules,
  updateSubscription,
  listPlans,
  createPlan,
  updatePlan,
  setPlanModules,
  listModules,
  updateModule,
  listSubscriptions,
  listInvoices,
  listUsage,
  listIntegrations,
  listDatabases,
  saveDatabase,
  testDatabase,
  initializeDatabase,
  migrateDatabase,
  disconnectDatabase,
  activateDatabase,
  rotateDatabaseSecret,
  probeDatabases,
  listTickets,
  createTicket,
  updateTicket,
  listAudit,
  listSettings,
  saveSetting,
  getEntitlementsForMe,
};
