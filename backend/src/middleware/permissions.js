const { mergeRolePermissions } = require('../constants/systemExtras');
const { featureOn } = require('../services/tenantPrefs');

/** Same matrix as System settings → Roles. The owner always keeps every permission. */
function hasPermission(req, key) {
  if (req.memberRole === 'owner') return true;
  const matrix = mergeRolePermissions(req.tenant?.settings?.rolePermissions);
  return matrix[req.memberRole]?.[key] === true;
}

function requirePermission(...keys) {
  return (req, res, next) => {
    if (keys.every((key) => hasPermission(req, key))) return next();
    res.status(403);
    return next(new Error('Your role does not have permission for this'));
  };
}

function requireFeature(key) {
  return (req, res, next) => {
    if (featureOn(req.tenant?.settings, key)) return next();
    res.status(403);
    return next(new Error('This feature is turned off in System settings'));
  };
}

module.exports = { hasPermission, requirePermission, requireFeature };
