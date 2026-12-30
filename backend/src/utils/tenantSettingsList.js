const crypto = require('crypto');
const { masterPrisma } = require('../config/db');

function newId() {
  return crypto.randomBytes(10).toString('hex');
}

async function readTenantSettings(_prisma, tenantId) {
  const tenant = await masterPrisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, name: true, slug: true, settings: true, branding: true },
  });
  if (!tenant) return null;
  const settings = tenant.settings && typeof tenant.settings === 'object' ? { ...tenant.settings } : {};
  return { tenant, settings };
}

async function writeTenantSettings(_prisma, tenantId, settings) {
  return masterPrisma.tenant.update({
    where: { id: tenantId },
    data: { settings },
  });
}

function asArray(v) {
  return Array.isArray(v) ? v : [];
}

module.exports = { newId, readTenantSettings, writeTenantSettings, asArray };
