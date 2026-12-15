const jwt = require('jsonwebtoken');
const crypto = require('crypto');

function timingSafeEqualStr(a, b) {
  const left = Buffer.from(String(a || ''), 'utf8');
  const right = Buffer.from(String(b || ''), 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function getOwnerVaultEmail() {
  return normalizeEmail(process.env.OWNER_VAULT_EMAIL);
}

function getOwnerVaultPassword() {
  return String(process.env.OWNER_VAULT_PASSWORD || '').trim();
}

function isOwnerVaultConfigured() {
  return Boolean(getOwnerVaultEmail() && getOwnerVaultPassword());
}

function vaultSecret() {
  return process.env.OWNER_VAULT_JWT_SECRET || process.env.JWT_SECRET || 'owner-vault-dev-secret';
}

function issueOwnerVaultToken(email) {
  return jwt.sign(
    { purpose: 'owner_vault', email: normalizeEmail(email) },
    vaultSecret(),
    { expiresIn: process.env.OWNER_VAULT_TOKEN_EXPIRES_IN || '12h' }
  );
}

function verifyOwnerVaultCredentials(email, password) {
  const expectedEmail = getOwnerVaultEmail();
  const expectedPassword = getOwnerVaultPassword();
  if (!expectedEmail || !expectedPassword) return { ok: false, reason: 'not_configured' };

  const emailOk = timingSafeEqualStr(normalizeEmail(email), expectedEmail);
  const passwordOk = timingSafeEqualStr(password, expectedPassword);
  if (!emailOk || !passwordOk) return { ok: false, reason: 'invalid' };
  return { ok: true };
}

function requireOwnerVault(req, res, next) {
  if (!isOwnerVaultConfigured()) {
    res.status(503);
    return next(new Error('Owner vault is not configured'));
  }

  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401);
    return next(new Error('Owner vault login required'));
  }

  try {
    const decoded = jwt.verify(token, vaultSecret());
    if (decoded?.purpose !== 'owner_vault') {
      res.status(401);
      return next(new Error('Invalid owner vault session'));
    }
    if (getOwnerVaultEmail() && normalizeEmail(decoded.email) !== getOwnerVaultEmail()) {
      res.status(401);
      return next(new Error('Invalid owner vault session'));
    }
    req.ownerVault = true;
    req.ownerVaultEmail = decoded.email;
    return next();
  } catch {
    res.status(401);
    return next(new Error('Owner vault session expired'));
  }
}

module.exports = {
  getOwnerVaultEmail,
  getOwnerVaultPassword,
  isOwnerVaultConfigured,
  issueOwnerVaultToken,
  verifyOwnerVaultCredentials,
  requireOwnerVault,
};
