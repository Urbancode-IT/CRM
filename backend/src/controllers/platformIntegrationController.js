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
const nodemailer = require('nodemailer');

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
  return {
    messagingApis: publicMessagingApis(tenant.settings || {}),
    integrations,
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
  const pass = String(req.body.pass || '');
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
  res.json({ integration: await disconnectTenantIntegration(req.params.id, 'email', 'smtp') });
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
  res.json({ integration: await disconnectTenantIntegration(req.params.id, 'ai', 'gemini') });
});

module.exports = {
  getClientIntegrations,
  saveClientMessaging,
  saveClientSmtp,
  testClientSmtp,
  disconnectClientSmtp,
  saveClientGemini,
  testClientGemini,
  disconnectClientGemini,
};
