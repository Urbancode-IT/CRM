const { masterPrisma } = require('../config/db');
const { getTenantContext } = require('../tenancy/tenantContext');
const { getChannelTemplate } = require('../constants/systemExtras');

/** Name and settings of a business: the given id, or the one this request/job runs for. */
async function loadTenantProfile(tenantId) {
  const id = tenantId || getTenantContext()?.tenantId;
  if (!id) return null;
  return masterPrisma.tenant.findUnique({
    where: { id: String(id) },
    select: { id: true, name: true, settings: true },
  });
}

/** Only an explicit "off" in System settings switches something off. */
function featureOn(settings, key) {
  return settings?.featureFlags?.[key] !== false;
}

function notificationOn(settings, key) {
  return settings?.notifications?.[key] !== false;
}

function fillVariables(text, vars) {
  return String(text).replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, key) => String(vars[key] ?? ''));
}

/** The business's own wording for a WhatsApp/SMS message, or null to use the built-in text. */
function channelBody(settings, code, vars) {
  const custom = settings?.channelTemplates?.[code];
  if (!getChannelTemplate(code) || !custom?.body) return null;
  return fillVariables(custom.body, vars);
}

function channelTemplateOn(settings, code) {
  return settings?.channelTemplates?.[code]?.status !== 'inactive';
}

module.exports = {
  loadTenantProfile,
  featureOn,
  notificationOn,
  fillVariables,
  channelBody,
  channelTemplateOn,
};
