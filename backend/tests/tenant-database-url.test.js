require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const { PrismaClient } = require('@prisma/client');
const { findPgBinary, parseDatabaseUrl } = require('../scripts/lib/pgTools');
const { encryptSecret } = require('../src/secrets/secretStore');
const { parsePostgresUrl, provisionTenantSchema } = require('../src/integrations/database/postgresAdapter');
const {
  testTenantConnection,
  getTenantPrisma,
  disconnectTenant,
  disconnectAllTenants,
} = require('../src/integrations/database/databaseManager');

const master = new PrismaClient();

function localOnly() {
  const db = parseDatabaseUrl(process.env.DATABASE_URL);
  return ['127.0.0.1', 'localhost'].includes(db.host);
}

function adminUrl(database) {
  const db = parseDatabaseUrl(process.env.DATABASE_URL);
  const auth = db.password
    ? `${encodeURIComponent(db.user)}:${encodeURIComponent(db.password)}`
    : encodeURIComponent(db.user);
  return `postgresql://${auth}@${db.host}:${db.port}/${database}`;
}

function runPg(bin, args) {
  const db = parseDatabaseUrl(process.env.DATABASE_URL);
  const env = { ...process.env };
  if (db.password) env.PGPASSWORD = db.password;
  const result = spawnSync(findPgBinary(bin), ['-h', db.host, '-p', String(db.port), '-U', db.user, ...args], {
    env,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`${bin} failed`);
  }
}

describe('isolated tenant database URL routing', { skip: !process.env.DATABASE_URL || !localOnly() }, () => {
  const stamp = Date.now();
  const dbA = `tusion_url_a_${stamp}`;
  const dbB = `tusion_url_b_${stamp}`;
  let tenantA;
  let tenantB;

  before(async () => {
    runPg('createdb', [dbA]);
    runPg('createdb', [dbB]);
    await provisionTenantSchema(adminUrl(dbA));
    await provisionTenantSchema(adminUrl(dbB));

    tenantA = await master.tenant.create({ data: { name: 'URL A', slug: `url-a-${stamp}` } });
    tenantB = await master.tenant.create({ data: { name: 'URL B', slug: `url-b-${stamp}` } });

    for (const [tenant, dbName] of [
      [tenantA, dbA],
      [tenantB, dbB],
    ]) {
      const secret = await master.secretReference.create({
        data: { kind: 'database_url', ciphertext: encryptSecret(JSON.stringify({ url: adminUrl(dbName) })) },
      });
      const parsed = parsePostgresUrl(adminUrl(dbName));
      await master.databaseConnectionMetadata.create({
        data: {
          tenantId: tenant.id,
          host: parsed.host,
          port: parsed.port,
          databaseName: parsed.databaseName,
          username: parsed.username,
          sslMode: 'disable',
          status: 'connected',
          schemaVersion: 'tusion-crm-1',
          migrationStatus: 'schema_ready',
          secretRefId: secret.id,
        },
      });
      const client = new PrismaClient({ datasources: { db: { url: adminUrl(dbName) } } });
      await client.tenant.create({
        data: { id: tenant.id, name: tenant.name, slug: tenant.slug },
      });
      await client.$disconnect();
    }
  });

  after(async () => {
    await disconnectAllTenants();
    for (const tenant of [tenantA, tenantB]) {
      if (!tenant) continue;
      const meta = await master.databaseConnectionMetadata.findUnique({ where: { tenantId: tenant.id } });
      await master.databaseConnectionMetadata.deleteMany({ where: { tenantId: tenant.id } });
      if (meta?.secretRefId) await master.secretReference.delete({ where: { id: meta.secretRefId } }).catch(() => {});
      await master.tenant.delete({ where: { id: tenant.id } }).catch(() => {});
    }
    try {
      runPg('dropdb', [dbA]);
    } catch {
      /* cleanup */
    }
    try {
      runPg('dropdb', [dbB]);
    } catch {
      /* cleanup */
    }
    await master.$disconnect();
  });

  it('connects client A and client B to their own databases', async () => {
    const a = await getTenantPrisma(tenantA.id);
    const b = await getTenantPrisma(tenantB.id);
    assert.equal(a.dedicated, true);
    assert.equal(b.dedicated, true);
    const aName = await a.prisma.$queryRawUnsafe('SELECT current_database() AS name');
    const bName = await b.prisma.$queryRawUnsafe('SELECT current_database() AS name');
    assert.equal(aName[0].name, dbA);
    assert.equal(bName[0].name, dbB);
  });

  it('writes students and payments only to the matching tenant database', async () => {
    const a = await getTenantPrisma(tenantA.id);
    const b = await getTenantPrisma(tenantB.id);
    const studentA = await a.prisma.student.create({ data: { tenantId: tenantA.id, name: 'A student' } });
    const studentB = await b.prisma.student.create({ data: { tenantId: tenantB.id, name: 'B student' } });
    await a.prisma.payment.create({
      data: {
        tenantId: tenantA.id,
        studentId: studentA.id,
        amount: 100,
        month: 1,
        year: 2026,
        dueDate: new Date('2026-01-05'),
      },
    });
    await b.prisma.payment.create({
      data: {
        tenantId: tenantB.id,
        studentId: studentB.id,
        amount: 200,
        month: 1,
        year: 2026,
        dueDate: new Date('2026-01-05'),
      },
    });

    assert.equal(await a.prisma.student.findFirst({ where: { id: studentB.id } }), null);
    assert.equal(await b.prisma.student.findFirst({ where: { id: studentA.id } }), null);
    assert.equal(await master.student.findFirst({ where: { id: studentA.id } }), null);
    assert.equal((await a.prisma.payment.count({ where: { tenantId: tenantA.id } })) >= 1, true);
    assert.equal((await b.prisma.payment.count({ where: { tenantId: tenantB.id } })) >= 1, true);
    assert.equal(await a.prisma.payment.count({ where: { tenantId: tenantB.id } }), 0);
  });

  it('rejects invalid credentials and does not fall back to master', async () => {
    await assert.rejects(
      () => testTenantConnection({ url: `postgresql://tusion_missing_role:bad@127.0.0.1:5432/${dbA}` }),
      /credentials were rejected|connection failed|not reachable/
    );
  });

  it('returns 503 when a connected tenant database is unavailable', async () => {
    await disconnectTenant(tenantA.id);
    await master.databaseConnectionMetadata.update({
      where: { tenantId: tenantA.id },
      data: { host: '127.0.0.1', port: 1, status: 'connected' },
    });
    const secret = await master.secretReference.create({
      data: {
        kind: 'database_url',
        ciphertext: encryptSecret(JSON.stringify({ url: `postgresql://postgres@127.0.0.1:1/${dbA}` })),
      },
    });
    const meta = await master.databaseConnectionMetadata.findUnique({ where: { tenantId: tenantA.id } });
    await master.databaseConnectionMetadata.update({
      where: { tenantId: tenantA.id },
      data: { secretRefId: secret.id, status: 'connected' },
    });
    await assert.rejects(() => getTenantPrisma(tenantA.id), /unavailable/);
    const failed = await master.databaseConnectionMetadata.findUnique({ where: { tenantId: tenantA.id } });
    assert.equal(failed.status, 'error');

    await master.databaseConnectionMetadata.update({
      where: { tenantId: tenantA.id },
      data: {
        host: meta.host,
        port: meta.port,
        secretRefId: meta.secretRefId,
        status: 'connected',
        lastError: '',
      },
    });
    await master.secretReference.delete({ where: { id: secret.id } }).catch(() => {});
  });

  it('rotates the stored connection URL', async () => {
    const next = await master.secretReference.create({
      data: { kind: 'database_url', ciphertext: encryptSecret(JSON.stringify({ url: adminUrl(dbA) })) },
    });
    const current = await master.databaseConnectionMetadata.findUnique({ where: { tenantId: tenantA.id } });
    await master.databaseConnectionMetadata.update({
      where: { tenantId: tenantA.id },
      data: { secretRefId: next.id, status: 'connected' },
    });
    if (current?.secretRefId) {
      await master.secretReference.delete({ where: { id: current.secretRefId } }).catch(() => {});
    }
    await disconnectTenant(tenantA.id);
    const resolved = await getTenantPrisma(tenantA.id);
    assert.equal(resolved.dedicated, true);
  });
});
