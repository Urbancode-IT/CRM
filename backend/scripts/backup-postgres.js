/**
 * Full PostgreSQL backup with AES-256-GCM encryption and SHA-256 integrity files.
 * Never overwrites an existing backup. Does not print connection strings or secrets.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { encryptSecret } = require('../src/secrets/secretStore');
const { findPgBinary, parseDatabaseUrl, backupsDir, ensureDir } = require('./lib/pgTools');

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function main() {
  const db = parseDatabaseUrl(process.env.DATABASE_URL);
  const pgDump = findPgBinary('pg_dump');
  const dir = backupsDir();
  ensureDir(dir);

  const id = `tusion-${db.database}-${stamp()}`;
  const dumpPath = path.join(dir, `${id}.dump`);
  const encPath = path.join(dir, `${id}.dump.enc`);
  const metaPath = path.join(dir, `${id}.json`);

  if (fs.existsSync(dumpPath) || fs.existsSync(encPath) || fs.existsSync(metaPath)) {
    throw new Error('Backup path already exists; refusing to overwrite');
  }

  const env = { ...process.env };
  if (db.password) env.PGPASSWORD = db.password;

  const dump = spawnSync(
    pgDump,
    ['-h', db.host, '-p', String(db.port), '-U', db.user, '-d', db.database, '-Fc', '-f', dumpPath],
    { env, encoding: 'utf8' }
  );
  if (dump.status !== 0) {
    if (fs.existsSync(dumpPath)) fs.unlinkSync(dumpPath);
    throw new Error('pg_dump failed');
  }

  const dumpStat = fs.statSync(dumpPath);
  if (!dumpStat.size) {
    throw new Error('Backup file is empty');
  }

  const dumpBytes = fs.readFileSync(dumpPath);
  const encrypted = encryptSecret(dumpBytes.toString('base64'));
  fs.writeFileSync(encPath, encrypted, { encoding: 'utf8', flag: 'wx' });

  const meta = {
    id,
    createdAt: new Date().toISOString(),
    database: db.database,
    host: db.host,
    format: 'pg_dump custom',
    dumpFile: path.basename(dumpPath),
    encryptedFile: path.basename(encPath),
    dumpBytes: dumpStat.size,
    dumpSha256: sha256File(dumpPath),
    encryptedSha256: sha256File(encPath),
    restoreVerified: false,
  };
  fs.writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, { flag: 'wx' });

  console.log(
    JSON.stringify(
      {
        ok: true,
        id,
        dumpBytes: meta.dumpBytes,
        dumpSha256: meta.dumpSha256,
        encryptedFile: meta.encryptedFile,
        restoreVerified: false,
        note: 'Backup file written. Restore verification is a separate step.',
      },
      null,
      2
    )
  );
}

try {
  main();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
