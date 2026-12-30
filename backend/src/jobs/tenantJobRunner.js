const { masterPrisma } = require('../config/db');
const { getTenantPrisma } = require('../integrations/database/databaseManager');
const { runWithTenantContext } = require('../tenancy/tenantContext');

async function forEachActiveTenant(fn) {
  const tenants = await masterPrisma.tenant.findMany({
    where: { status: 'active' },
    select: { id: true },
  });
  for (const tenant of tenants) {
    try {
      const resolved = await getTenantPrisma(tenant.id);
      await runWithTenantContext(
        {
          tenantId: tenant.id,
          prisma: resolved.prisma,
          dedicated: resolved.dedicated,
        },
        () => fn(tenant.id, resolved)
      );
    } catch (err) {
      console.error('[jobs] tenant failed', tenant.id, err.message);
      if (err.statusCode === 503) {
        console.error('[jobs] dedicated database unavailable; tenant writes skipped', tenant.id);
      }
    }
  }
}

module.exports = { forEachActiveTenant };
