const crypto = require('crypto');
const { masterPrisma: prisma } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const emailService = require('../services/emailService');
const { hashPassword } = require('../utils/password');
const { writeAudit } = require('../utils/audit');
const { revokeOtherSessions } = require('../services/sessionService');

function hashCode(code) {
  return crypto.createHash('sha256').update(String(code)).digest('hex');
}

const forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '')
    .toLowerCase()
    .trim();
  if (!email) {
    res.status(400);
    throw new Error('Email is required');
  }

  const user = await prisma.user.findFirst({ where: { email } });

  // Always return the same message to avoid account enumeration.
  const okMessage = {
    ok: true,
    message: 'If an account exists for that email, a reset code was sent.',
  };

  if (!user || (!user.password && user.authProvider === 'google')) {
    return res.json(okMessage);
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  await prisma.otpChallenge.create({
    data: {
      channel: 'email',
      destination: email,
      purpose: 'password_reset',
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      meta: { userId: String(user.id) },
    },
  });

  await emailService.sendOtpEmail(email, { code, purpose: 'password reset' });
  res.json(okMessage);
});

const resetPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '')
    .toLowerCase()
    .trim();
  const code = String(req.body.code || '').trim();
  const newPassword = String(req.body.newPassword || '');

  if (!email || !code) {
    res.status(400);
    throw new Error('Email and code are required');
  }
  if (newPassword.length < 8) {
    res.status(400);
    throw new Error('New password must be at least 8 characters');
  }

  const challenge = await prisma.otpChallenge.findFirst({
    where: {
      destination: email,
      purpose: 'password_reset',
      consumed: false,
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!challenge || challenge.expiresAt < new Date()) {
    res.status(400);
    throw new Error('Reset code expired. Request a new one.');
  }
  if (challenge.attempts >= 5) {
    res.status(400);
    throw new Error('Too many attempts. Request a new code.');
  }
  if (challenge.codeHash !== hashCode(code)) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: challenge.attempts + 1 },
    });
    res.status(400);
    throw new Error('Invalid reset code');
  }

  const userId = challenge.meta?.userId;
  const user = userId
    ? await prisma.user.findUnique({ where: { id: String(userId) } })
    : await prisma.user.findFirst({ where: { email } });

  if (!user) {
    res.status(404);
    throw new Error('Account not found');
  }

  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { consumed: true },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: await hashPassword(newPassword),
      authProvider: 'local',
    },
  });
  await revokeOtherSessions(user.id, null);

  await writeAudit({
    userId: user.id,
    action: 'account.password.reset',
    entityType: 'User',
    entityId: user.id,
  });

  res.json({ ok: true, message: 'Password updated. You can sign in now.' });
});

module.exports = { forgotPassword, resetPassword };
