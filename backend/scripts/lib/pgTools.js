const fs = require('fs');
const path = require('path');
const { URL } = require('url');

function findPgBinary(name) {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const fromEnv = process.env.PG_BIN_DIR ? path.join(process.env.PG_BIN_DIR, exe) : '';
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;

  const pathDirs = String(process.env.PATH || '').split(path.delimiter);
  for (const dir of pathDirs) {
    const candidate = path.join(dir, exe);
    if (candidate && fs.existsSync(candidate)) return candidate;
  }

  if (process.platform === 'win32') {
    const root = 'C:\\Program Files\\PostgreSQL';
    if (fs.existsSync(root)) {
      const versions = fs.readdirSync(root).sort().reverse();
      for (const version of versions) {
        const candidate = path.join(root, version, 'bin', exe);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }

  const err = new Error(`${name} was not found. Install PostgreSQL client tools or set PG_BIN_DIR.`);
  err.statusCode = 500;
  throw err;
}

function parseDatabaseUrl(raw) {
  if (!raw) {
    throw new Error('DATABASE_URL is required');
  }
  const normalized = String(raw).replace(/^postgresql:/, 'http:').replace(/^postgres:/, 'http:');
  const parsed = new URL(normalized);
  const database = decodeURIComponent((parsed.pathname || '').replace(/^\//, '').split('?')[0] || '');
  return {
    host: parsed.hostname || '127.0.0.1',
    port: parsed.port || '5432',
    user: decodeURIComponent(parsed.username || ''),
    password: decodeURIComponent(parsed.password || ''),
    database,
  };
}

function backupsDir() {
  return path.join(__dirname, '..', '..', 'backups');
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

module.exports = { findPgBinary, parseDatabaseUrl, backupsDir, ensureDir };
