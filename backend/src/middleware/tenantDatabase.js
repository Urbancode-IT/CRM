const asyncHandler = require('../utils/asyncHandler');
const { getTenantPrisma } = require('../integrations/database/databaseManager');
const { enterTenantContext } = require('../tenancy/tenantContext');

async function attachResolvedTenant(req, tenantId) {
  const resolved = await getTenantPrisma(tenantId);
  req.tenantDbDedicated = resolved.dedicated;
  req.db = resolved.prisma;
  enterTenantContext({
    tenantId: String(tenantId),
    prisma: resolved.prisma,
    dedicated: resolved.dedicated,
  });
  return resolved;
}

const attachTenantDatabase = asyncHandler(async (req, res, next) => {
  if (!req.tenantId) return next();
  await attachResolvedTenant(req, req.tenantId);
  next();
});

module.exports = { attachTenantDatabase, attachResolvedTenant };
