const { masterPrisma } = require('../config/db');
const { encryptSecret, decryptSecret } = require('../secrets/secretStore');
const { getTenantContext } = require('../tenancy/tenantContext');

function publicIntegration(row) {
  if (!row) return null;
  return {
    id: row.id,
    type: row.type,
    provider: row.provider,
    status: row.status,
    configMeta: row.configMeta || {},
    lastTestedAt: row.lastTestedAt,
    lastError: row.lastError,
    hasSecret: Boolean(row.secretRefId),
  };
}

async function listTenantIntegrations(tenantId) {
  const rows = await masterPrisma.integration.findMany({
    where: { tenantId: String(tenantId) },
    orderBy: { type: 'asc' },
  });
  return rows.map(publicIntegration);
}

async function loadTenantIntegration(tenantId, type, provider) {
  return masterPrisma.integration.findFirst({
    where: {
      tenantId: String(tenantId),
      type: String(type),
      ...(provider ? { provider: String(provider) } : {}),
    },
    include: { secretRef: true },
  });
}

async function readSecretJson(row) {
  if (!row?.secretRef?.ciphertext) return null;
  try {
    return JSON.parse(decryptSecret(row.secretRef.ciphertext));
  } catch {
    return null;
  }
}

async function saveTenantIntegration(tenantId, { type, provider, configMeta = {}, secret }) {
  const existing = await loadTenantIntegration(tenantId, type, provider);
  let secretRefId = existing?.secretRefId || null;
  if (secret && typeof secret === 'object') {
    const ciphertext = encryptSecret(JSON.stringify(secret));
    if (secretRefId) {
      await masterPrisma.secretReference.update({
        where: { id: secretRefId },
        data: { ciphertext, rotatedAt: new Date() },
      });
    } else {
      const created = await masterPrisma.secretReference.create({
        data: { kind: `${type}:${provider}`, ciphertext },
      });
      secretRefId = created.id;
    }
  }

  const data = {
    type: String(type),
    provider: String(provider),
    status: 'configured',
    configMeta,
    lastError: '',
    secretRefId,
  };

  const row = existing
    ? await masterPrisma.integration.update({ where: { id: existing.id }, data })
    : await masterPrisma.integration.create({
        data: { tenantId: String(tenantId), ...data },
      });
  return publicIntegration(row);
}

async function getActiveTenantId() {
  return getTenantContext()?.tenantId || null;
}

async function getTenantSmtpConfig(tenantId) {
  const row = await loadTenantIntegration(tenantId, 'email', 'smtp');
  if (!row) return null;
  const secret = await readSecretJson(row);
  if (!secret?.host || !secret?.user) return null;
  return {
    host: secret.host,
    port: Number(secret.port || 587),
    user: secret.user,
    pass: secret.pass || '',
    fromName: secret.fromName || row.configMeta?.fromName || 'Tusion',
    fromEmail: secret.fromEmail || secret.user,
  };
}

async function getTenantGeminiKey(tenantId) {
  const row = await loadTenantIntegration(tenantId, 'ai', 'gemini');
  const secret = await readSecretJson(row);
  return secret?.apiKey || null;
}

async function disconnectTenantIntegration(tenantId, type, provider) {
  const existing = await loadTenantIntegration(tenantId, type, provider);
  if (!existing) return null;
  if (existing.secretRefId) {
    await masterPrisma.secretReference.delete({ where: { id: existing.secretRefId } }).catch(() => {});
  }
  const row = await masterPrisma.integration.update({
    where: { id: existing.id },
    data: {
      status: 'disconnected',
      secretRefId: null,
      lastError: '',
    },
  });
  return publicIntegration(row);
}

async function markIntegrationTest(tenantId, type, provider, { ok, error }) {
  const existing = await loadTenantIntegration(tenantId, type, provider);
  if (!existing) return null;
  const row = await masterPrisma.integration.update({
    where: { id: existing.id },
    data: {
      status: ok ? 'connected' : 'error',
      lastTestedAt: new Date(),
      lastError: ok ? '' : String(error || 'Test failed').slice(0, 180),
    },
  });
  return publicIntegration(row);
}

module.exports = {
  publicIntegration,
  listTenantIntegrations,
  loadTenantIntegration,
  saveTenantIntegration,
  getActiveTenantId,
  getTenantSmtpConfig,
  getTenantGeminiKey,
  readSecretJson,
  disconnectTenantIntegration,
  markIntegrationTest,
};
