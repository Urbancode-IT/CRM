const asyncHandler = require('../utils/asyncHandler');
const { getTenantPrisma } = require('../integrations/database/databaseManager');
const { enterTenantContext, runWithTenantContext } = require('../tenancy/tenantContext');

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
  const resolved = await getTenantPrisma(req.tenantId);
  req.tenantDbDedicated = resolved.dedicated;
  req.db = resolved.prisma;
  // The rest of the request runs inside this context, so mail, messages and AI use the business's
  // own accounts. `prisma` stays null on purpose: CRM requests read and write the shared database
  // until a business has been moved to its dedicated one with an approved cutover.
  runWithTenantContext(
    { tenantId: String(req.tenantId), prisma: null, dedicated: resolved.dedicated },
    next
  );
});

module.exports = { attachTenantDatabase, attachResolvedTenant };
