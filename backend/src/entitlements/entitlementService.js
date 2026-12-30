const { masterPrisma: prisma } = require('../config/db');

async function listEnabledModuleKeys(tenantId) {
  const rows = await prisma.tenantModule.findMany({
    where: { tenantId: String(tenantId), enabled: true },
    include: { module: true },
  });
  return rows
    .filter((row) => row.module?.isActive && row.module?.isAvailable)
    .map((row) => row.module.key);
}

async function tenantHasModule(tenantId, key) {
  const keys = await listEnabledModuleKeys(tenantId);
  if (!keys.length) {
    // No registry rows yet: do not lock out a live workspace.
    return true;
  }
  return keys.includes(key);
}

async function getEntitlements(tenantId) {
  const [subscription, moduleKeys] = await Promise.all([
    prisma.subscription.findUnique({
      where: { tenantId: String(tenantId) },
      include: { plan: true },
    }),
    listEnabledModuleKeys(tenantId),
  ]);
  return {
    plan: subscription?.plan
      ? {
          id: subscription.plan.id,
          code: subscription.plan.code,
          name: subscription.plan.name,
          limits: subscription.plan.limits,
        }
      : null,
    subscriptionStatus: subscription?.status || null,
    modules: moduleKeys,
  };
}

module.exports = {
  listEnabledModuleKeys,
  tenantHasModule,
  getEntitlements,
};
