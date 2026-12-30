const { protect, requireTenant, requireActiveSubscription } = require('./auth');
const { requireModule, attachEntitlements } = require('./entitlements');
const { attachTenantDatabase } = require('./tenantDatabase');

function crmGuards(moduleKey) {
  return [
    protect,
    requireTenant,
    requireActiveSubscription,
    requireModule(moduleKey),
    attachEntitlements,
    attachTenantDatabase,
  ];
}

module.exports = { crmGuards };
