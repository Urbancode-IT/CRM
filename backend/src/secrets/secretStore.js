const crypto = require('crypto');

const ALGO = 'aes-256-gcm';

function encryptionKey() {
  const raw = process.env.SECRETS_ENCRYPTION_KEY || process.env.JWT_SECRET || '';
  if (!raw || raw.length < 16) {
    const err = new Error('SECRETS_ENCRYPTION_KEY or JWT_SECRET must be set to store secrets');
    err.statusCode = 500;
    throw err;
  }
  return crypto.createHash('sha256').update(String(raw)).digest();
}

function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

function decryptSecret(ciphertext) {
  const buf = Buffer.from(String(ciphertext || ''), 'base64');
  if (buf.length < 29) {
    throw new Error('Invalid secret payload');
  }
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = crypto.createDecipheriv(ALGO, encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

module.exports = { encryptSecret, decryptSecret };
