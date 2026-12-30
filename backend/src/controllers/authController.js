const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const { masterPrisma: prisma } = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/password');
const { verifyMfaToken } = require('../utils/generateToken');
const asyncHandler = require('../utils/asyncHandler');
const { loadSampleData } = require('../services/demoDataService');
const { createTenantForOwner, ensurePlans } = require('../services/tenantBootstrap');
const { readTenantSettings, writeTenantSettings } = require('../utils/tenantSettingsList');
const { writeAudit } = require('../utils/audit');
const { revokeSessionById } = require('../services/sessionService');
const { clearAuthCookies, readAccessToken } = require('../utils/authCookie');
const { refreshTokenPair } = require('../services/authTokens');
const {
  issueAuthResponse,
  toPublicUser,
  findSubscriptionWithPlan,
  resolveMembershipContext,
  ensureWorkspace,
  mfaChallenge,
} = require('../services/authResponse');
const { verifyMfaCode } = require('../services/mfaService');
const { publicTenant, PUBLIC_SETTING_KEYS } = require('../utils/publicSettings');
const pick = require('../utils/pick');

const logout = asyncHandler(async (req, res) => {
  try {
    const token = readAccessToken(req);
    if (token) {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.decode(token);
      if (decoded?.sid) await revokeSessionById(decoded.sid);
    }
  } catch {
    /* ignore */
  }
  clearAuthCookies(res);
  res.json({ ok: true });
});

const refreshSession = asyncHandler(async (req, res) => {
  const { user, membership } = await refreshTokenPair(req, res);
  let tenant = null;
  let subscription = null;
  if (membership?.tenantId) {
    tenant = await prisma.tenant.findUnique({ where: { id: membership.tenantId } });
    subscription = await findSubscriptionWithPlan(membership.tenantId);
  }
  res.json({ user: toPublicUser(user, membership, tenant, subscription) });
});

function getGoogleClient() {
  if (!process.env.GOOGLE_CLIENT_ID) return null;
  return new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
}

const register = asyncHandler(async (req, res) => {
  await ensurePlans();
  const { name, email, password, businessName, businessCategory } = req.body;
  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Name, email, and password are required');
  }
  if (String(password).length < 8) {
    res.status(400);
    throw new Error('Password must be at least 8 characters');
  }

  const exists = await prisma.user.findFirst({ where: { email: String(email).toLowerCase().trim() } });
  if (exists) {
    const err = new Error('Email already registered. Please log in instead.');
    err.statusCode = 409;
    throw err;
  }

  const user = await prisma.user.create({
    data: {
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password: await hashPassword(password),
      role: 'admin',
      instituteName: (businessName || '').trim(),
    },
  });

  const { tenant, membership } = await createTenantForOwner({
    user,
    name: businessName || `${name}'s Workspace`,
    businessCategory: businessCategory || 'tuition',
  });

  const subscription = await findSubscriptionWithPlan(tenant.id);
  await writeAudit({
    tenantId: tenant.id,
    userId: user.id,
    action: 'tenant.register',
    entityType: 'Tenant',
    entityId: tenant.id,
  });

  const freshUser = (await prisma.user.findUnique({ where: { id: user.id } })) || user;
  await issueAuthResponse(res, freshUser, membership, tenant, subscription, req, 201);
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findFirst({ where: { email: (email || '').toLowerCase() } });

  if (!user || !(await comparePassword(password, user.password))) {
    res.status(401);
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  if (user.mfaEnabled) {
    return res.json(mfaChallenge(user));
  }

  const { membership, tenant, subscription } = await ensureWorkspace(user);
  await issueAuthResponse(res, user, membership, tenant, subscription, req);
});

const verifyMfaLogin = asyncHandler(async (req, res) => {
  const { mfaToken, code } = req.body;
  if (!mfaToken || !code) {
    res.status(400);
    throw new Error('MFA token and code are required');
  }

  let decoded;
  try {
    decoded = verifyMfaToken(mfaToken);
  } catch {
    res.status(401);
    throw new Error('MFA session expired. Sign in again.');
  }

  const user = await prisma.user.findUnique({ where: { id: decoded.id } });
  if (!user || !user.mfaEnabled) {
    res.status(401);
    throw new Error('MFA is not enabled for this account');
  }

  const ok = await verifyMfaCode(user, code);
  if (!ok) {
    res.status(400);
    throw new Error('Invalid MFA code');
  }

  const { membership, tenant, subscription } = await ensureWorkspace(user);
  await issueAuthResponse(res, user, membership, tenant, subscription, req);
});

const googleConfig = asyncHandler(async (_req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  res.json({
    enabled: Boolean(clientId),
    clientId,
  });
});

const googleLogin = asyncHandler(async (req, res) => {
  await ensurePlans();
  const { credential } = req.body;
  if (!credential) {
    res.status(400);
    throw new Error('Google credential is required');
  }
  const googleClient = getGoogleClient();
  if (!googleClient) {
    res.status(503);
    throw new Error('Google Sign-In is not configured. Set GOOGLE_CLIENT_ID on the server.');
  }

  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  if (!payload?.email || !payload.email_verified) {
    res.status(401);
    throw new Error('Google account email is not verified');
  }

  const email = String(payload.email).toLowerCase().trim();
  const googleId = payload.sub;
  const name = (payload.name || email.split('@')[0] || 'User').trim();
  const avatarUrl = payload.picture || '';

  let user = await prisma.user.findFirst({
    where: { OR: [{ googleId }, { email }] },
  });
  let isNew = false;

  if (!user) {
    isNew = true;
    user = await prisma.user.create({
      data: {
        name,
        email,
        password: await hashPassword(crypto.randomBytes(32).toString('hex')),
        authProvider: 'google',
        googleId,
        avatarUrl,
        role: 'admin',
      },
    });
  }

  const linkGoogle = async () => {
    const data = {};
    if (!user.googleId) data.googleId = googleId;
    if (avatarUrl && !user.avatarUrl) data.avatarUrl = avatarUrl;
    if (user.authProvider !== 'google' && !user.password) data.authProvider = 'google';
    if (Object.keys(data).length) {
      user = await prisma.user.update({ where: { id: user.id }, data });
    }
  };

  if (user.mfaEnabled) {
    await linkGoogle();
    return res.json(mfaChallenge(user));
  }

  // Link only after the workspace check, so a pending invite stays a pending invite.
  const { membership, tenant, subscription, created } = await ensureWorkspace(user);
  await linkGoogle();
  if (created && isNew) {
    await writeAudit({
      tenantId: tenant.id,
      userId: user.id,
      action: 'tenant.register.google',
      entityType: 'Tenant',
      entityId: tenant.id,
    });
  }

  const freshUser = (await prisma.user.findUnique({ where: { id: user.id } })) || user;
  await issueAuthResponse(res, freshUser, membership, tenant, subscription, req);
});

const me = asyncHandler(async (req, res) => {
  const { membership, tenant, subscription } = await resolveMembershipContext(
    req.user,
    req.tenantId
  );
  res.json({ user: toPublicUser(req.user, membership, tenant, subscription) });
});

const completeOnboarding = asyncHandler(async (req, res) => {
  const {
    instituteName,
    studentCount,
    timeZone,
    language,
    currencyLocale,
    loadSampleData: shouldLoadSample,
    businessCategory,
  } = req.body;

  const name = (instituteName || '').trim();
  if (!name) {
    res.status(400);
    throw new Error('Institute Name cannot be empty.');
  }

  let parsedCount = null;
  if (studentCount !== undefined && studentCount !== null && studentCount !== '') {
    parsedCount = Number(studentCount);
    if (Number.isNaN(parsedCount) || parsedCount < 0) {
      res.status(400);
      throw new Error('Student Count must be a valid number.');
    }
  }

  let user = await prisma.user.findUnique({ where: { id: req.user.id } });
  let { membership, tenant } = await resolveMembershipContext(user, req.tenantId);

  if (!tenant) {
    const created = await createTenantForOwner({ user, name, businessCategory });
    tenant = created.tenant;
    membership = created.membership;
  } else {
    const { settings } = await readTenantSettings(prisma, tenant.id);
    settings.timeZone = timeZone || settings.timeZone || 'Asia/Kolkata';
    settings.language = language || settings.language || 'en-US';
    settings.currencyLocale = currencyLocale || settings.currencyLocale || 'India';
    const tenantData = { name };
    if (businessCategory) tenantData.businessCategory = businessCategory;
    tenant = await writeTenantSettings(prisma, tenant.id, settings, tenantData);
  }

  user = await prisma.user.update({
    where: { id: user.id },
    data: {
      instituteName: name,
      studentCount: parsedCount,
      timeZone: timeZone || 'Asia/Kolkata',
      language: language || 'en-US',
      currencyLocale: currencyLocale || 'India',
      onboardingCompleted: true,
      activeTenantId: tenant.id,
    },
  });

  let sampleData = null;
  if (shouldLoadSample && !req.user.onboardingCompleted) {
    sampleData = await loadSampleData(tenant.id);
  }

  const subscription = await findSubscriptionWithPlan(tenant.id);
  res.json({
    user: toPublicUser(user, membership, tenant, subscription),
    sampleData,
  });
});

const dismissFeatureIntro = asyncHandler(async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { featureIntroSeen: true },
  });
  const { membership, tenant, subscription } = await resolveMembershipContext(user, req.tenantId);
  res.json({ user: toPublicUser(user, membership, tenant, subscription) });
});

const updateProfile = asyncHandler(async (req, res) => {
  const existing = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!existing) {
    res.status(404);
    throw new Error('User not found');
  }

  const allowed = pick(req.body, [
    'name',
    'displayName',
    'gender',
    'country',
    'state',
    'language',
    'timeZone',
    'mobile',
    'currencyLocale',
  ]);

  const data = {};
  if (allowed.name !== undefined) {
    const name = String(allowed.name).trim();
    if (!name) {
      res.status(400);
      throw new Error('Full name is required.');
    }
    data.name = name;
  }
  if (allowed.displayName !== undefined) data.displayName = String(allowed.displayName).trim();
  if (allowed.gender !== undefined) data.gender = String(allowed.gender).trim();
  if (allowed.country !== undefined) data.country = String(allowed.country).trim();
  if (allowed.state !== undefined) data.state = String(allowed.state).trim();
  if (allowed.language !== undefined) data.language = String(allowed.language).trim() || 'en-US';
  if (allowed.timeZone !== undefined) data.timeZone = String(allowed.timeZone).trim() || 'Asia/Kolkata';
  if (allowed.mobile !== undefined) data.mobile = String(allowed.mobile).trim();
  if (allowed.currencyLocale !== undefined) {
    data.currencyLocale = String(allowed.currencyLocale).trim() || 'India';
  }

  const user = Object.keys(data).length
    ? await prisma.user.update({ where: { id: existing.id }, data })
    : existing;
  const { membership, tenant, subscription } = await resolveMembershipContext(user, req.tenantId);
  res.json({ user: toPublicUser(user, membership, tenant, subscription) });
});

const updateTenantSettings = asyncHandler(async (req, res) => {
  if (!req.tenant) {
    res.status(400);
    throw new Error('Workspace required');
  }
  const allowed = pick(req.body, ['name', 'businessCategory', 'branding', 'settings']);
  const data = {};
  if (allowed.name) data.name = String(allowed.name).trim();
  if (allowed.businessCategory) data.businessCategory = allowed.businessCategory;
  if (allowed.branding) {
    data.branding = { ...(req.tenant.branding || {}), ...allowed.branding };
  }
  let nextSettings = null;
  if (allowed.settings) {
    // Only general preferences here; integrations and records have their own, validated endpoints.
    const changes = pick(allowed.settings, PUBLIC_SETTING_KEYS);
    const current = await readTenantSettings(prisma, req.tenant.id);
    nextSettings = Object.assign(current.settings, changes);
  }

  let { tenant } = req;
  if (nextSettings) tenant = await writeTenantSettings(prisma, req.tenant.id, nextSettings, data);
  else if (Object.keys(data).length) {
    tenant = await prisma.tenant.update({ where: { id: req.tenant.id }, data });
  }

  if (allowed.name) {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { instituteName: tenant.name },
    });
    req.user.instituteName = tenant.name;
  }

  res.json({ tenant: publicTenant(tenant) });
});

module.exports = {
  register,
  login,
  logout,
  refreshSession,
  verifyMfaLogin,
  googleConfig,
  googleLogin,
  me,
  updateProfile,
  completeOnboarding,
  dismissFeatureIntro,
  updateTenantSettings,
};
