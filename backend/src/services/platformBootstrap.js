const { masterPrisma: prisma } = require('../config/db');
const { PLATFORM_MODULES, PLAN_MODULE_KEYS } = require('../constants/platformModules');
const { ensurePlans } = require('./tenantBootstrap');

async function ensurePlatformModules() {
  for (const mod of PLATFORM_MODULES) {
    await prisma.platformModule.upsert({
      where: { key: mod.key },
      update: {
        name: mod.name,
        description: mod.description,
        icon: mod.icon,
        route: mod.route,
        permissions: mod.permissions,
        dependencies: mod.dependencies,
        sortOrder: mod.sortOrder,
        isActive: true,
        isAvailable: true,
      },
      create: { ...mod, isActive: true, isAvailable: true },
    });
  }
}

async function ensurePlanModuleMaps() {
  const [plans, modules] = await Promise.all([
    prisma.plan.findMany(),
    prisma.platformModule.findMany(),
  ]);
  const byKey = Object.fromEntries(modules.map((m) => [m.key, m]));

  for (const plan of plans) {
    const keys = PLAN_MODULE_KEYS[plan.code] || PLAN_MODULE_KEYS.trial;
    for (const key of keys) {
      const mod = byKey[key];
      if (!mod) continue;
      await prisma.planModule.upsert({
        where: { planId_moduleId: { planId: plan.id, moduleId: mod.id } },
        update: {},
        create: { planId: plan.id, moduleId: mod.id },
      });
    }
  }
}

async function grantAllModulesToTenant(tenantId, source = 'plan') {
  const modules = await prisma.platformModule.findMany({ where: { isActive: true } });
  for (const mod of modules) {
    await prisma.tenantModule.upsert({
      where: { tenantId_moduleId: { tenantId, moduleId: mod.id } },
      update: { enabled: true },
      create: { tenantId, moduleId: mod.id, source, enabled: true },
    });
  }
}

async function applyPlanModulesToTenant(tenantId, planId, { keepOverrides = true } = {}) {
  const planModules = await prisma.planModule.findMany({ where: { planId } });
  const wanted = new Set(planModules.map((row) => row.moduleId));
  const existing = await prisma.tenantModule.findMany({ where: { tenantId } });

  for (const row of planModules) {
    await prisma.tenantModule.upsert({
      where: { tenantId_moduleId: { tenantId, moduleId: row.moduleId } },
      update: keepOverrides ? {} : { enabled: true, source: 'plan' },
      create: { tenantId, moduleId: row.moduleId, source: 'plan', enabled: true },
    });
  }

  if (!keepOverrides) {
    for (const row of existing) {
      if (row.source === 'override') continue;
      if (!wanted.has(row.moduleId)) {
        await prisma.tenantModule.update({
          where: { id: row.id },
          data: { enabled: false },
        });
      }
    }
  }
}

async function backfillExistingTenants() {
  const tenants = await prisma.tenant.findMany({ select: { id: true } });
  for (const tenant of tenants) {
    const count = await prisma.tenantModule.count({ where: { tenantId: tenant.id } });
    if (count === 0) {
      // Preserve current CRM access for live workspaces.
      await grantAllModulesToTenant(tenant.id, 'plan');
    }
  }
}

async function ensurePlatformAdminRows() {
  const supers = await prisma.user.findMany({ where: { isSuperAdmin: true }, select: { id: true } });
  for (const user of supers) {
    await prisma.platformAdmin.upsert({
      where: { userId: user.id },
      update: { status: 'active' },
      create: { userId: user.id, role: 'admin', status: 'active' },
    });
  }
}

async function ensureAdvancedPlan() {
  await prisma.plan.upsert({
    where: { code: 'advanced' },
    update: {},
    create: {
      code: 'advanced',
      name: 'Advanced',
      description: 'Full platform modules for larger institutes',
      priceMonthly: 1999,
      priceYearly: 19990,
      limits: { users: 100, modules: 200, records: 100000, workflows: 200, forms: 200, batches: 200, students: 5000, staff: 100, branches: 20 },
      features: ['core_crm', 'ai', 'reports', 'multi_branch'],
      sortOrder: 4,
    },
  });
  await prisma.plan.upsert({
    where: { code: 'custom' },
    update: {},
    create: {
      code: 'custom',
      name: 'Custom',
      description: 'Custom module combination assigned by UrbanCode',
      priceMonthly: 0,
      priceYearly: 0,
      limits: { users: 50, modules: 200, records: 50000, workflows: 100, forms: 100, batches: 100, students: 2000, staff: 50, branches: 10 },
      features: ['custom'],
      sortOrder: 5,
    },
  });
}

async function bootstrapPlatform() {
  await ensurePlans();
  await ensureAdvancedPlan();
  await ensurePlatformModules();
  await ensurePlanModuleMaps();
  await backfillExistingTenants();
  await ensurePlatformAdminRows();
}

module.exports = {
  bootstrapPlatform,
  grantAllModulesToTenant,
  applyPlanModulesToTenant,
  ensurePlatformModules,
};
