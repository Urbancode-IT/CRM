const { masterPrisma: prisma } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const messagingService = require('../services/messagingService');
const emailService = require('../services/emailService');
const { generateOtpCode, hashCode, consumeOtpChallenge } = require('../utils/otp');
const { issueAuthResponse, ensureWorkspace, mfaChallenge } = require('../services/authResponse');

function readContact(body) {
  const phone = String(body.phone || '').trim();
  const email = String(body.email || '')
    .toLowerCase()
    .trim();
  return { phone, email };
}

/** Mobile numbers are not unique, so a number shared by several accounts matches none of them. */
async function findUserByMobile(phone) {
  const target = messagingService.normalizePhone(phone);
  if (target.length < 10) return null;
  const rows = await prisma.user.findMany({ where: { mobile: { endsWith: target.slice(-4) } } });
  const matches = rows.filter((row) => messagingService.normalizePhone(row.mobile) === target);
  return matches.length === 1 ? matches[0] : null;
}

const requestLoginOtp = asyncHandler(async (req, res) => {
  const { phone, email } = readContact(req.body);
  if (!phone && !email) {
    res.status(400);
    throw new Error('Phone or email is required');
  }

  // The account is looked up by the same contact the code is sent to, never by the other one.
  const user = phone
    ? await findUserByMobile(phone)
    : await prisma.user.findFirst({ where: { email } });

  if (user) {
    const code = generateOtpCode();
    const destination = phone ? messagingService.normalizePhone(user.mobile) : user.email;
    await prisma.otpChallenge.create({
      data: {
        channel: phone ? 'sms' : 'email',
        destination,
        purpose: 'login',
        codeHash: hashCode(code),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        meta: { userId: String(user.id) },
      },
    });
    if (phone) {
      const body = `Tusion login code: ${code}`;
      await messagingService.sendSms({ to: destination, body });
      await messagingService.sendWhatsApp({ to: destination, body });
    } else {
      await emailService.sendOtpEmail(destination, { code, purpose: 'login' });
    }
  }

  // Same answer with or without an account. Codes belong only in SMS/email.
  res.json({
    ok: true,
    message: 'If an account exists for this contact, an OTP was sent.',
  });
});

const verifyLoginOtp = asyncHandler(async (req, res) => {
  const { phone, email } = readContact(req.body);
  const challenge = await consumeOtpChallenge({
    destination: phone ? messagingService.normalizePhone(phone) : email,
    purpose: 'login',
    code: req.body.code,
    expiredMessage: 'OTP expired',
    invalidMessage: 'Invalid OTP',
  });

  const userId = challenge.meta?.userId;
  const user = userId ? await prisma.user.findUnique({ where: { id: String(userId) } }) : null;
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  if (user.mfaEnabled) return res.json(mfaChallenge(user));

  const { membership, tenant, subscription } = await ensureWorkspace(user);
  await issueAuthResponse(res, user, membership, tenant, subscription, req);
});

module.exports = { requestLoginOtp, verifyLoginOtp };
