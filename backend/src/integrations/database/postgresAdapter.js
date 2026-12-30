const path = require('path');
const { execFile } = require('child_process');
const { PrismaClient } = require('@prisma/client');

const SCHEMA_VERSION = 'tusion-crm-1';
const REQUIRED_TABLES = ['Student', 'Parent', 'Course', 'Batch', 'Instructor', 'Attendance', 'Payment', 'Task'];

function withPoolParams(url) {
  const limit = Number(process.env.TENANT_DB_CONNECTION_LIMIT || 5);
  const poolTimeout = Number(process.env.TENANT_DB_POOL_TIMEOUT || 10);
  const connectTimeout = Number(process.env.TENANT_DB_CONNECT_TIMEOUT || 10);
  const join = url.includes('?') ? '&' : '?';
  if (/[?&]connection_limit=/.test(url)) return url;
  return `${url}${join}connection_limit=${limit}&pool_timeout=${poolTimeout}&connect_timeout=${connectTimeout}`;
}

function buildPostgresUrl({ host, port, databaseName, username, password, sslMode }) {
  const user = encodeURIComponent(username || '');
  const pass = encodeURIComponent(password || '');
  const auth = pass ? `${user}:${pass}` : user;
  const db = encodeURIComponent(databaseName || '');
  const ssl = sslMode && sslMode !== 'disable' ? `?sslmode=${encodeURIComponent(sslMode)}` : '';
  return withPoolParams(`postgresql://${auth}@${host}:${Number(port) || 5432}/${db}${ssl}`);
}

function safeUrlError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function parsePostgresUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) throw safeUrlError('Database connection URL is required');
  if (!/^postgres(ql)?:\/\//i.test(value)) {
    throw safeUrlError('Database URL must start with postgresql://');
  }
  let parsed;
  try {
    parsed = new URL(value.replace(/^postgresql:/i, 'http:').replace(/^postgres:/i, 'http:'));
  } catch {
    throw safeUrlError('Database URL format is invalid');
  }
  const databaseName = decodeURIComponent((parsed.pathname || '').replace(/^\//, '').split('?')[0] || '');
  if (!parsed.hostname || !databaseName || !parsed.username) {
    throw safeUrlError('Database URL must include host, database name, and username');
  }
  const sslMode = parsed.searchParams.get('sslmode') || 'prefer';
  return {
    url: value,
    host: parsed.hostname,
    port: Number(parsed.port || 5432),
    databaseName,
    username: decodeURIComponent(parsed.username || ''),
    password: decodeURIComponent(parsed.password || ''),
    sslMode,
  };
}

function maskDatabaseName(name) {
  const value = String(name || '');
  if (!value) return '';
  if (value.length <= 2) return '*'.repeat(value.length);
  return `${value[0]}${'*'.repeat(Math.max(value.length - 2, 1))}${value[value.length - 1]}`;
}

function createTenantPrisma(url) {
  return new PrismaClient({
    datasources: { db: { url: withPoolParams(url) } },
    log: ['error'],
  });
}

function classifyConnectionError(err) {
  const text = String(err?.message || '').toLowerCase();
  const code = String(err?.code || err?.errorCode || '');
  if (
    code === 'P1000' ||
    text.includes('password') ||
    text.includes('authentication') ||
    text.includes('role') ||
    text.includes('denied access')
  ) {
    return safeUrlError('Database credentials were rejected', 400);
  }
  if (text.includes('ssl') || text.includes('tls')) {
    return safeUrlError('SSL connection failed', 400);
  }
  if (
    code === 'P1001' ||
    text.includes('timeout') ||
    text.includes('econnrefused') ||
    text.includes('enotfound') ||
    text.includes("can't reach")
  ) {
    return safeUrlError('Database is not reachable', 400);
  }
  return safeUrlError('Database connection failed', 400);
}

async function testPostgresConnection(url) {
  const parsed = typeof url === 'string' && /^postgres/i.test(url) ? parsePostgresUrl(url) : null;
  const client = createTenantPrisma(parsed ? parsed.url : url);
  try {
    await client.$connect();
    await client.$queryRawUnsafe('SELECT 1');
    const dbRows = await client.$queryRawUnsafe('SELECT current_database() AS name');
    const privRows = await client.$queryRawUnsafe(
      "SELECT has_schema_privilege(current_user, 'public', 'CREATE') AS can_create, has_schema_privilege(current_user, 'public', 'USAGE') AS can_use"
    );
    const canCreate = Boolean(privRows?.[0]?.can_create);
    const canUse = Boolean(privRows?.[0]?.can_use);
    if (!canUse) {
      throw safeUrlError('Database permissions are insufficient');
    }
    return {
      ok: true,
      databaseName: dbRows?.[0]?.name || parsed?.databaseName || '',
      canCreateSchema: canCreate,
      sslMode: parsed?.sslMode || 'prefer',
    };
  } catch (err) {
    if (err.statusCode) throw err;
    throw classifyConnectionError(err);
  } finally {
    await client.$disconnect().catch(() => {});
  }
}

function provisionTenantSchema(url) {
  const cwd = path.join(__dirname, '../../..');
  const prismaCli = path.join(cwd, 'node_modules', 'prisma', 'build', 'index.js');
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      [prismaCli, 'db', 'push', '--skip-generate'],
      {
        cwd,
        env: { ...process.env, DATABASE_URL: withPoolParams(url) },
        timeout: 120000,
        windowsHide: true,
      },
      (err) => {
        if (err) {
          reject(safeUrlError('Could not initialize tenant database schema', 503));
          return;
        }
        resolve({ ok: true, schemaVersion: SCHEMA_VERSION });
      }
    );
  });
}

async function inspectTenantSchema(url) {
  const client = createTenantPrisma(url);
  try {
    await client.$connect();
    const rows = await client.$queryRawUnsafe(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`
    );
    const tables = new Set((rows || []).map((row) => row.tablename));
    const missing = REQUIRED_TABLES.filter((name) => !tables.has(name));
    const indexRows = await client.$queryRawUnsafe(
      `SELECT tablename FROM pg_indexes WHERE schemaname = 'public'`
    );
    const indexed = new Set((indexRows || []).map((row) => row.tablename));
    const missingIndexes = REQUIRED_TABLES.filter((name) => tables.has(name) && !indexed.has(name));
    return {
      ready: missing.length === 0 && missingIndexes.length === 0,
      missing,
      missingIndexes,
      tableCount: tables.size,
      schemaVersion: missing.length || missingIndexes.length ? '' : SCHEMA_VERSION,
    };
  } finally {
    await client.$disconnect().catch(() => {});
  }
}

module.exports = {
  SCHEMA_VERSION,
  REQUIRED_TABLES,
  buildPostgresUrl,
  parsePostgresUrl,
  maskDatabaseName,
  createTenantPrisma,
  testPostgresConnection,
  provisionTenantSchema,
  inspectTenantSchema,
  withPoolParams,
};
