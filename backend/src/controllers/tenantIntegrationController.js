const asyncHandler = require('../utils/asyncHandler');
const {
  listTenantIntegrations,
  saveTenantIntegration,
  loadTenantIntegration,
  readSecretJson,
  disconnectTenantIntegration,
  markIntegrationTest,
} = require('../integrations/tenantIntegrations');
const nodemailer = require('nodemailer');

const listMine = asyncHandler(async (req, res) => {
  res.json({ integrations: await listTenantIntegrations(req.tenantId) });
});

const rejectClientWrite = asyncHandler(async (_req, res) => {
  res.status(403);
  throw new Error('Integrations are configured by the platform');
});

const saveSmtp = asyncHandler(async (req, res) => {
  const host = String(req.body.host || '').trim();
  const user = String(req.body.user || '').trim();
  const pass = String(req.body.pass || '');
  if (!host || !user || !pass) {
    res.status(400);
    throw new Error('SMTP host, user, and password are required');
  }
  const integration = await saveTenantIntegration(req.tenantId, {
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
  res.json({ integration });
});

const testSmtp = asyncHandler(async (req, res) => {
  const row = await loadTenantIntegration(req.tenantId, 'email', 'smtp');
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
    await markIntegrationTest(req.tenantId, 'email', 'smtp', { ok: true });
    res.json({ ok: true });
  } catch (err) {
    await markIntegrationTest(req.tenantId, 'email', 'smtp', { ok: false, error: 'SMTP verification failed' });
    throw err;
  }
});

const testGemini = asyncHandler(async (req, res) => {
  const row = await loadTenantIntegration(req.tenantId, 'ai', 'gemini');
  const secret = await readSecretJson(row);
  const apiKey = secret?.apiKey || '';
  if (!apiKey) {
    res.status(400);
    throw new Error('Save a Gemini API key first');
  }
  const model = row?.configMeta?.model || process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}?key=${encodeURIComponent(apiKey)}`
  );
  if (!response.ok) {
    await markIntegrationTest(req.tenantId, 'ai', 'gemini', { ok: false, error: 'Gemini key validation failed' });
    res.status(400);
    throw new Error('Gemini key validation failed');
  }
  await markIntegrationTest(req.tenantId, 'ai', 'gemini', { ok: true });
  res.json({ ok: true });
});

const disconnectSmtp = asyncHandler(async (req, res) => {
  res.json({ integration: await disconnectTenantIntegration(req.tenantId, 'email', 'smtp') });
});

const disconnectGemini = asyncHandler(async (req, res) => {
  res.json({ integration: await disconnectTenantIntegration(req.tenantId, 'ai', 'gemini') });
});

const saveGemini = asyncHandler(async (req, res) => {
  const apiKey = String(req.body.apiKey || '').trim();
  if (!apiKey) {
    res.status(400);
    throw new Error('Gemini API key is required');
  }
  const integration = await saveTenantIntegration(req.tenantId, {
    type: 'ai',
    provider: 'gemini',
    configMeta: { model: String(req.body.model || 'gemini-2.0-flash') },
    secret: { apiKey },
  });
  res.json({ integration });
});

module.exports = {
  listMine,
  rejectClientWrite,
  saveSmtp,
  testSmtp,
  saveGemini,
  testGemini,
  disconnectSmtp,
  disconnectGemini,
};
