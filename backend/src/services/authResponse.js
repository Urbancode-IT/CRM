const { masterPrisma: prisma } = require('../config/db');
const { clearAuthCookies } = require('../utils/authCookie');
const { publicTenantSettings } = require('../utils/publicSettings');
const { generateMfaToken } = require('../utils/generateToken');
const { issueTokenPair } = require('./authTokens');
const { createTenantForOwner } = require('./tenantBootstrap');

async function issueAuthResponse(res, user, membership, tenant, subscription, req, status = 200) {
  try {
    await issueTokenPair(res, user, membership, req);
  } catch (err) {
    console.error('[session] create failed', err.message);
    clearAuthCookies(res);
    const misconfigured =
      /JWT_SECRET must be set/i.test(err.message || '') ||
      /secret or private key/i.test(err.message || '');
    const error = new Error(
      misconfigured
        ? 'Server auth is misconfigured (JWT_SECRET). Contact the administrator.'
        : 'Could not create secure session'
    );
    error.statusCode = 500;
    throw error;
  }
  // Tokens live only in httpOnly cookies — never return JWT/password secrets in JSON.
  res.status(status).json({
    user: toPublicUser(user, membership, tenant, subscription),
  });
}

function toPublicUser(user, membership = null, tenant = null, subscription = null) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: membership?.role || user.role,
    isSuperAdmin: Boolean(user.isSuperAdmin),
    onboardingCompleted: Boolean(user.onboardingCompleted),
    featureIntroSeen: Boolean(user.featureIntroSeen),
    instituteName: user.instituteName || tenant?.name || '',
    studentCount: user.studentCount ?? null,
    timeZone: user.timeZone || tenant?.settings?.timeZone || 'Asia/Kolkata',
    language: user.language || tenant?.settings?.language || 'en-US',
    currencyLocale: user.currencyLocale || tenant?.settings?.currencyLocale || 'India',
    displayName: user.displayName || user.name || '',
    gender: user.gender || '',
    country: user.country || 'India',
    state: user.state || '',
    mobile: user.mobile || '',
    secondaryEmail: user.secondaryEmail || '',
    avatarUrl: user.avatarUrl || '',
    authProvider: user.authProvider || 'local',
    mfaEnabled: Boolean(user.mfaEnabled),
    loginAlerts: user.loginAlerts !== false,
    emailMarketing: Boolean(user.emailMarketing),
    shareAnalytics: user.shareAnalytics !== false,
    tenantId: tenant?.id || user.activeTenantId || null,
    tenant: tenant
      ? {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          businessCategory: tenant.businessCategory,
          branding: tenant.branding,
          settings: publicTenantSettings(tenant.settings),
          status: tenant.status,
          trialEndsAt: tenant.trialEndsAt,
        }
      : null,
    membershipRole: membership?.role || null,
    subscription: subscription
      ? {
          status: subscription.status,
          billingCycle: subscription.billingCycle,
          currentPeriodEnd: subscription.currentPeriodEnd,
          plan: subscription.plan
            ? {
                id: subscription.plan.id || subscription.planId,
                code: subscription.plan.code,
                name: subscription.plan.name,
                limits: subscription.plan.limits,
              }
            : null,
        }
      : null,
  };
}

function findSubscriptionWithPlan(tenantId) {
  return prisma.subscription.findFirst({
    where: { tenantId },
    include: { plan: true },
  });
}

async function resolveMembershipContext(user, preferredTenantId = null) {
  const tenantId = preferredTenantId || user.activeTenantId;
  let membership = null;
  if (tenantId) {
    membership = await prisma.membership.findFirst({
      where: { userId: user.id, tenantId, status: 'active' },
    });
  }
  if (!membership) {
    membership = await prisma.membership.findFirst({
      where: { userId: user.id, status: 'active' },
      orderBy: { createdAt: 'asc' },
    });
  }
  let tenant = null;
  let subscription = null;
  if (membership) {
    tenant = await prisma.tenant.findUnique({ where: { id: membership.tenantId } });
    subscription = await findSubscriptionWithPlan(membership.tenantId);
    if (String(user.activeTenantId) !== String(membership.tenantId)) {
      await prisma.user.update({
        where: { id: user.id },
        data: { activeTenantId: membership.tenantId },
      });
      user.activeTenantId = membership.tenantId;
      if ('activeTenant' in user) user.activeTenant = membership.tenantId;
    }
  }
  return { membership, tenant, subscription };
}

/**
 * First sign-in of an account without any workspace creates one. An account that
 * was invited or disabled somewhere must not get a free workspace instead.
 */
async function ensureWorkspace(user) {
  const context = await resolveMembershipContext(user);
  if (context.membership || user.isSuperAdmin) return { ...context, created: false };

  const existing = await prisma.membership.findMany({
    where: { userId: user.id },
    select: { status: true },
  });
  if (existing.length) {
    const invited = existing.some((m) => m.status === 'invited');
    const err = new Error(
      invited
        ? 'Accept the invitation in your email before signing in.'
        : 'Your access to this workspace was disabled. Contact your workspace admin.'
    );
    err.statusCode = 403;
    throw err;
  }

  const { tenant, membership } = await createTenantForOwner({
    user,
    name: user.instituteName || `${user.name}'s Workspace`,
    businessCategory: 'tuition',
  });
  return {
    membership,
    tenant,
    subscription: await findSubscriptionWithPlan(tenant.id),
    created: true,
  };
}

function mfaChallenge(user) {
  return {
    mfaRequired: true,
    mfaToken: generateMfaToken(user.id),
    message: 'Enter the code from your authenticator app',
  };
}

module.exports = {
  issueAuthResponse,
  toPublicUser,
  findSubscriptionWithPlan,
  resolveMembershipContext,
  ensureWorkspace,
  mfaChallenge,
};
