const crypto = require('crypto');
const { masterPrisma: prisma } = require('../config/db');

const MAX_OTP_ATTEMPTS = 5;

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashCode(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex');
}

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

/**
 * Check a code against the newest open challenge for this destination.
 * The attempt is counted before the comparison, in one conditional update,
 * so parallel guesses cannot get past the cap. Returns the consumed challenge.
 */
async function consumeOtpChallenge({ destination, purpose, code, expiredMessage, invalidMessage }) {
  const challenge = destination
    ? await prisma.otpChallenge.findFirst({
        where: { destination, purpose, consumed: false },
        orderBy: { createdAt: 'desc' },
      })
    : null;
  if (!challenge || challenge.expiresAt < new Date()) throw badRequest(expiredMessage);

  const counted = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumed: false, attempts: { lt: MAX_OTP_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (!counted.count) throw badRequest('Too many attempts. Request a new code.');
  if (challenge.codeHash !== hashCode(String(code || '').trim())) throw badRequest(invalidMessage);

  const consumed = await prisma.otpChallenge.updateMany({
    where: { id: challenge.id, consumed: false },
    data: { consumed: true },
  });
  if (!consumed.count) throw badRequest(expiredMessage);
  return challenge;
}

module.exports = { MAX_OTP_ATTEMPTS, generateOtpCode, hashCode, consumeOtpChallenge };
