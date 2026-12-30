/**
 * Restore drill. Restores into a scratch database only.
 * Refuses to restore over the live DATABASE_URL database name.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { decryptSecret } = require('../src/secrets/secretStore');
const { findPgBinary, parseDatabaseUrl, backupsDir } = require('./lib/pgTools');

function arg(name, fallback = '') {
  const idx = process.argv.indexOf(name);
  if (idx === -1) return fallback;
  return process.argv[idx + 1] || fallback;
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function run(bin, args, env) {
  const result = spawnSync(bin, args, { env, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`${path.basename(bin)} failed`);
  }
  return result;
}

function latestMeta() {
  const dir = backupsDir();
  if (!fs.existsSync(dir)) throw new Error('No backups directory');
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => ({ name, time: fs.statSync(path.join(dir, name)).mtimeMs }))
    .sort((a, b) => b.time - a.time);
  if (!files.length) throw new Error('No backup metadata found');
  return path.join(dir, files[0].name);
}

function main() {
  const live = parseDatabaseUrl(process.env.DATABASE_URL);
  const scratch = arg('--scratch-db', `tusion_restore_verify_${Date.now()}`);
  if (scratch === live.database) {
    throw new Error('Refusing to restore over the live database');
  }

  const metaPath = arg('--meta', latestMeta());
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const dir = path.dirname(metaPath);
  const dumpPath = path.join(dir, meta.dumpFile);
  const encPath = path.join(dir, meta.encryptedFile);

  if (!fs.existsSync(dumpPath) || !fs.existsSync(encPath)) {
    throw new Error('Backup dump or encrypted file is missing');
  }
  if (sha256File(dumpPath) !== meta.dumpSha256) {
    throw new Error('Dump checksum mismatch');
  }
  if (sha256File(encPath) !== meta.encryptedSha256) {
    throw new Error('Encrypted backup checksum mismatch');
  }

  const decrypted = Buffer.from(decryptSecret(fs.readFileSync(encPath, 'utf8')), 'base64');
  const decryptedHash = crypto.createHash('sha256').update(decrypted).digest('hex');
  if (decryptedHash !== meta.dumpSha256) {
    throw new Error('Decrypted backup does not match dump checksum');
  }

  const env = { ...process.env };
  if (live.password) env.PGPASSWORD = live.password;
  const psql = findPgBinary('psql');
  const createdb = findPgBinary('createdb');
  const pgRestore = findPgBinary('pg_restore');
  const dropdb = findPgBinary('dropdb');

  run(createdb, ['-h', live.host, '-p', String(live.port), '-U', live.user, scratch], env);
  try {
    run(
      pgRestore,
      ['-h', live.host, '-p', String(live.port), '-U', live.user, '-d', scratch, '--no-owner', dumpPath],
      env
    );
    const count = run(
      psql,
      ['-h', live.host, '-p', String(live.port), '-U', live.user, '-d', scratch, '-tAc', 'SELECT COUNT(*) FROM "Tenant"'],
      env
    );
    const tenantCount = Number(String(count.stdout || '').trim());
    if (!Number.isFinite(tenantCount)) {
      throw new Error('Restore verification query failed');
    }

    meta.restoreVerified = true;
    meta.restoreVerifiedAt = new Date().toISOString();
    meta.scratchDatabase = scratch;
    meta.scratchTenantCount = tenantCount;
    fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`);

    console.log(
      JSON.stringify(
        {
          ok: true,
          restoreVerified: true,
          scratchDatabase: scratch,
          scratchTenantCount: tenantCount,
          liveDatabaseUntouched: live.database,
        },
        null,
        2
      )
    );
  } finally {
    if (process.argv.includes('--drop-scratch')) {
      spawnSync(dropdb, ['-h', live.host, '-p', String(live.port), '-U', live.user, scratch], { env });
    }
  }
}

try {
  main();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
