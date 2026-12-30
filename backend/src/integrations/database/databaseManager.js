const { masterPrisma: prisma } = require('../../config/db');
const { decryptSecret } = require('../../secrets/secretStore');
const {
  SCHEMA_VERSION,
  buildPostgresUrl,
  parsePostgresUrl,
  createTenantPrisma,
  testPostgresConnection,
  provisionTenantSchema,
  inspectTenantSchema,
} = require('./postgresAdapter');

const pools = new Map();
const IDLE_MS = Number(process.env.TENANT_DB_IDLE_MS || 10 * 60 * 1000);
const MAX_POOLS = Number(process.env.TENANT_DB_MAX_POOLS || 50);
let idleTimer = null;

function cacheKey(tenantId) {
  return String(tenantId);
}

function dedicatedUnavailable(message) {
  const err = new Error(message || 'Tenant database unavailable');
  err.statusCode = 503;
  return err;
}

function parseMasterTarget() {
  const raw = process.env.DATABASE_URL || '';
  try {
    const parsed = new URL(raw.replace(/^postgresql:/, 'http:').replace(/^postgres:/, 'http:'));
    return {
      host: parsed.hostname,
      port: String(parsed.port || '5432'),
      databaseName: decodeURIComponent((parsed.pathname || '').replace(/^\//, '').split('?')[0] || ''),
    };
  } catch {
    return null;
  }
}

function assertNotMasterDatabase({ host, port, databaseName }) {
  const master = parseMasterTarget();
  if (!master) return;
  const sameHost = String(host || '').toLowerCase() === String(master.host || '').toLowerCase();
  const samePort = String(port || 5432) === String(master.port || '5432');
  const sameDb = String(databaseName || '') === String(master.databaseName || '');
  if (sameHost && samePort && sameDb) {
    const err = new Error('Tenant database must not reuse the shared master database');
    err.statusCode = 400;
    throw err;
  }
}

async function loadConnection(tenantId) {
  return prisma.databaseConnectionMetadata.findUnique({
    where: { tenantId: String(tenantId) },
    include: { secretRef: true },
  });
}

function usesDedicatedDatabase(meta) {
  return Boolean(meta && meta.status === 'connected' && meta.secretRef);
}

function expectsDedicatedDatabase(meta) {
  if (!meta) return false;
  if (meta.routingVerifiedAt) return true;
  return meta.status === 'connected' || meta.status === 'error';
}

function startIdleSweeper() {
  if (idleTimer) return;
  idleTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, cached] of pools.entries()) {
      if (now - cached.lastUsedAt > IDLE_MS) {
        cached.prisma.$disconnect().catch(() => {});
        pools.delete(key);
      }
    }
  }, 60 * 1000);
  if (typeof idleTimer.unref === 'function') idleTimer.unref();
}

function evictIfNeeded() {
  if (pools.size < MAX_POOLS) return;
  let oldestKey = null;
  let oldest = Infinity;
  for (const [key, cached] of pools.entries()) {
    if (cached.lastUsedAt < oldest) {
      oldest = cached.lastUsedAt;
      oldestKey = key;
    }
  }
  if (oldestKey) {
    const cached = pools.get(oldestKey);
    cached?.prisma.$disconnect().catch(() => {});
    pools.delete(oldestKey);
  }
}

async function ping(client) {
  await client.$queryRawUnsafe('SELECT 1');
}

async function markUnavailable(tenantId) {
  await prisma.databaseConnectionMetadata
    .update({
      where: { tenantId: String(tenantId) },
      data: {
        status: 'error',
        lastError: 'Tenant database connection failed',
      },
    })
    .catch(() => {});
}

function readConnectionUrl(meta) {
  if (!meta?.secretRef?.ciphertext) {
    throw dedicatedUnavailable('Tenant database credentials are missing');
  }
  let plain;
  try {
    plain = decryptSecret(meta.secretRef.ciphertext);
  } catch {
    throw dedicatedUnavailable('Tenant database credentials could not be read');
  }
  try {
    const parsed = JSON.parse(plain);
    if (parsed?.url) return parsed.url;
  } catch {
    /* legacy password-only secret */
  }
  if (/^postgres(ql)?:\/\//i.test(plain)) return plain;
  return buildPostgresUrl({
    host: meta.host,
    port: meta.port,
    databaseName: meta.databaseName,
    username: meta.username,
    password: plain,
    sslMode: meta.sslMode,
  });
}

async function connectDedicated(tenantId, meta) {
  const url = readConnectionUrl(meta);
  const client = createTenantPrisma(url);
  try {
    await client.$connect();
    await ping(client);
  } catch {
    await client.$disconnect().catch(() => {});
    await markUnavailable(tenantId);
    throw dedicatedUnavailable('Tenant database unavailable');
  }
  return client;
}

async function getTenantPrisma(tenantId) {
  startIdleSweeper();
  const meta = await loadConnection(tenantId);

  if (meta?.routingVerifiedAt && meta.status === 'disconnected') {
    throw dedicatedUnavailable('Tenant database unavailable');
  }

  const dedicatedRequired = expectsDedicatedDatabase(meta) || usesDedicatedDatabase(meta);
  if (!dedicatedRequired) {
    return { prisma, dedicated: false, meta };
  }
  if (!meta?.secretRef) {
    await markUnavailable(tenantId);
    throw dedicatedUnavailable('Tenant database unavailable');
  }

  const key = cacheKey(tenantId);
  const cached = pools.get(key);
  if (cached?.prisma) {
    try {
      await ping(cached.prisma);
      cached.lastUsedAt = Date.now();
      return { prisma: cached.prisma, dedicated: true, meta };
    } catch {
      await cached.prisma.$disconnect().catch(() => {});
      pools.delete(key);
    }
  }

  evictIfNeeded();
  const client = await connectDedicated(tenantId, meta);
  pools.set(key, { prisma: client, dedicated: true, lastUsedAt: Date.now() });
  await prisma.databaseConnectionMetadata.update({
    where: { tenantId: String(tenantId) },
    data: { status: 'connected', lastSuccessAt: new Date(), lastError: '' },
  });
  return { prisma: client, dedicated: true, meta };
}

async function disconnectTenant(tenantId) {
  const key = cacheKey(tenantId);
  const cached = pools.get(key);
  if (cached?.prisma) {
    await cached.prisma.$disconnect().catch(() => {});
    pools.delete(key);
  }
}

async function disconnectAllTenants() {
  const ids = [...pools.keys()];
  for (const id of ids) {
    await disconnectTenant(id);
  }
}

async function testTenantConnection(config) {
  const parsed = config.url ? parsePostgresUrl(config.url) : config;
  assertNotMasterDatabase(parsed);
  const url = config.url || buildPostgresUrl(parsed);
  return testPostgresConnection(url);
}

async function probeDedicatedHealth(tenantId) {
  const meta = await loadConnection(tenantId);
  if (!expectsDedicatedDatabase(meta) && meta?.status !== 'connected') {
    return {
      tenantId,
      status: meta?.status || 'not_configured',
      ok: meta?.status !== 'error',
      dedicated: false,
    };
  }
  try {
    await getTenantPrisma(tenantId);
    return { tenantId, status: 'connected', ok: true, dedicated: true };
  } catch (err) {
    return { tenantId, status: 'error', ok: false, dedicated: true, message: 'Tenant database unavailable' };
  }
}

async function copyTenantControlRow(tenantId, client) {
  const tenant = await prisma.tenant.findUnique({ where: { id: String(tenantId) } });
  if (!tenant) return;
  const data = {
    name: tenant.name,
    slug: tenant.slug,
    businessCategory: tenant.businessCategory,
    branding: tenant.branding,
    settings: tenant.settings,
    status: tenant.status,
    trialEndsAt: tenant.trialEndsAt,
  };
  await client.tenant.upsert({
    where: { id: tenant.id },
    update: data,
    create: { id: tenant.id, ...data },
  });
}

async function initializeDedicatedSchema(tenantId) {
  const meta = await loadConnection(tenantId);
  if (!meta?.secretRef) {
    const err = new Error('Save and test a database connection first');
    err.statusCode = 400;
    throw err;
  }
  const url = readConnectionUrl(meta);
  const parsed = parsePostgresUrl(url);
  assertNotMasterDatabase(parsed);
  const test = await testPostgresConnection(url);
  if (!test.canCreateSchema) {
    const err = new Error('Database user cannot create schema objects');
    err.statusCode = 400;
    throw err;
  }
  const before = await inspectTenantSchema(url);
  if (!before.ready) {
    await provisionTenantSchema(url);
  }
  const after = await inspectTenantSchema(url);
  if (!after.ready) {
    const err = new Error('Schema initialization did not create the required tables');
    err.statusCode = 503;
    throw err;
  }
  const client = createTenantPrisma(url);
  try {
    await client.$connect();
    await copyTenantControlRow(tenantId, client);
  } finally {
    await client.$disconnect().catch(() => {});
  }
  await disconnectTenant(tenantId);
  return {
    schemaVersion: SCHEMA_VERSION,
    migrationStatus: 'schema_ready',
    tablesVerified: true,
    indexesVerified: true,
  };
}

async function verifyDedicatedRouting(tenantId) {
  const resolved = await getTenantPrisma(tenantId);
  if (!resolved.dedicated) {
    const err = new Error('Tenant database routing is not active');
    err.statusCode = 409;
    throw err;
  }
  await resolved.prisma.$queryRawUnsafe('SELECT 1');
  return { ok: true };
}

async function tenantHasSharedCrmRows(tenantId) {
  const [students, payments, attendance] = await Promise.all([
    prisma.student.count({ where: { tenantId: String(tenantId) } }),
    prisma.payment.count({ where: { tenantId: String(tenantId) } }),
    prisma.attendance.count({ where: { tenantId: String(tenantId) } }),
  ]);
  return students + payments + attendance > 0;
}

async function sharedCrmCounts(tenantId) {
  const id = String(tenantId);
  const [students, parents, payments, attendance, tasks] = await Promise.all([
    prisma.student.count({ where: { tenantId: id } }),
    prisma.parent.count({ where: { tenantId: id } }),
    prisma.payment.count({ where: { tenantId: id } }),
    prisma.attendance.count({ where: { tenantId: id } }),
    prisma.task.count({ where: { tenantId: id } }),
  ]);
  return { students, parents, payments, attendance, tasks };
}

module.exports = {
  getTenantPrisma,
  disconnectTenant,
  disconnectAllTenants,
  testTenantConnection,
  loadConnection,
  usesDedicatedDatabase,
  expectsDedicatedDatabase,
  initializeDedicatedSchema,
  provisionDedicatedDatabase: initializeDedicatedSchema,
  verifyDedicatedRouting,
  tenantHasSharedCrmRows,
  sharedCrmCounts,
  assertNotMasterDatabase,
  probeDedicatedHealth,
  readConnectionUrl,
};
