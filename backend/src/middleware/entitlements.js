const asyncHandler = require('../utils/asyncHandler');
const { tenantHasModule, getEntitlements } = require('../entitlements/entitlementService');

const attachEntitlements = asyncHandler(async (req, res, next) => {
  if (!req.tenantId) return next();
  req.entitlements = await getEntitlements(req.tenantId);
  next();
});

function requireModule(moduleKey) {
  return asyncHandler(async (req, res, next) => {
    if (!req.tenantId) {
      res.status(400);
      throw new Error('Workspace context required');
    }
    const allowed = await tenantHasModule(req.tenantId, moduleKey);
    if (!allowed) {
      res.status(403);
      throw new Error('This module is not included in the current plan');
    }
    next();
  });
}

module.exports = { requireModule, attachEntitlements };
