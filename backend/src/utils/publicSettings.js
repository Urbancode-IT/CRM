const { toApi } = require('./toApi');

/** Settings every signed-in member may see. Tokens, payroll, expenses etc. stay server-side. */
const PUBLIC_SETTING_KEYS = ['timeZone', 'language', 'currencyLocale'];

function publicTenantSettings(settings) {
  const source = settings && typeof settings === 'object' ? settings : {};
  return Object.fromEntries(
    PUBLIC_SETTING_KEYS.filter((key) => source[key] !== undefined).map((key) => [key, source[key]])
  );
}

/** Tenant row for API responses, without the private part of settings. */
function publicTenant(tenant) {
  return { ...toApi(tenant), settings: publicTenantSettings(tenant.settings) };
}

module.exports = { publicTenant, PUBLIC_SETTING_KEYS, publicTenantSettings };
