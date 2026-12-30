const crypto = require('crypto');
const { masterPrisma: prisma } = require('../config/db');
const { verifyTotp } = require('../utils/totp');

const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

/**
 * Verify a TOTP or one-time backup code for a user row.
 * Failures are counted per user (not per login token), so signing in again
 * does not give a fresh set of guesses.
 */
async function verifyMfaCode(user, code) {
  const where = { destination: `mfa:${user.id}`, purpose: 'mfa_failure' };
  const failures = await prisma.otpChallenge.count({
    where: { ...where, expiresAt: { gt: new Date() } },
  });
  if (failures >= MAX_FAILURES) {
    const err = new Error('Too many wrong codes. Try again in 15 minutes.');
    err.statusCode = 429;
    throw err;
  }

  const normalized = String(code || '').trim().toUpperCase().replace(/\s/g, '');
  let ok = Boolean(normalized && user.mfaSecret && verifyTotp(user.mfaSecret, normalized));
  if (!ok && normalized) {
    const hash = crypto.createHash('sha256').update(normalized).digest('hex');
    if ((user.mfaBackupCodes || []).includes(hash)) {
      const used = await prisma.user.updateMany({
        where: { id: user.id, mfaBackupCodes: { has: hash } },
        data: { mfaBackupCodes: user.mfaBackupCodes.filter((c) => c !== hash) },
      });
      ok = used.count > 0;
    }
  }

  if (ok) {
    await prisma.otpChallenge.deleteMany({ where });
    return true;
  }
  await prisma.otpChallenge.create({
    data: {
      ...where,
      channel: 'totp',
      codeHash: '',
      consumed: true,
      expiresAt: new Date(Date.now() + WINDOW_MS),
    },
  });
  return false;
}

module.exports = { verifyMfaCode };
