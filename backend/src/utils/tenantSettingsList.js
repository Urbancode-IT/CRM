const crypto = require('crypto');
const { masterPrisma } = require('../config/db');

/** Remembers what each settings key looked like when it was read. Symbol keys never reach JSON. */
const SNAPSHOT = Symbol('settingsSnapshot');

function newId() {
  return crypto.randomBytes(10).toString('hex');
}

function withSnapshot(settings) {
  const source = settings && typeof settings === 'object' ? settings : {};
  const before = Object.fromEntries(Object.entries(source).map(([k, v]) => [k, JSON.stringify(v)]));
  return { ...source, [SNAPSHOT]: before };
}

async function readTenantSettings(_prisma, tenantId) {
  const tenant = await masterPrisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, name: true, slug: true, settings: true, branding: true },
  });
  if (!tenant) return null;
  return { tenant, settings: withSnapshot(tenant.settings) };
}

async function lockSettings(tx, tenantId) {
  const rows = await tx.$queryRaw`SELECT "settings" FROM "Tenant" WHERE "id" = ${tenantId} FOR UPDATE`;
  if (!rows.length) {
    const err = new Error('Workspace not found');
    err.statusCode = 404;
    throw err;
  }
  return rows[0].settings && typeof rows[0].settings === 'object' ? rows[0].settings : {};
}

/**
 * Save settings that came from readTenantSettings. Only the keys that changed are written, on top
 * of the current row, so saving an announcement cannot undo a payroll run saved a moment earlier.
 * If someone else changed the same key in between, nothing is written (409).
 * `extra` holds other Tenant columns to update in the same transaction.
 */
async function writeTenantSettings(_prisma, tenantId, settings, extra = {}) {
  const before = settings[SNAPSHOT];
  if (!before) throw new Error('writeTenantSettings needs settings from readTenantSettings');
  const keys = new Set([...Object.keys(before), ...Object.keys(settings)]);
  const changed = [...keys].filter((key) => JSON.stringify(settings[key]) !== before[key]);

  return masterPrisma.$transaction(async (tx) => {
    const next = { ...(await lockSettings(tx, tenantId)) };
    for (const key of changed) {
      if (JSON.stringify(next[key]) !== before[key]) {
        const err = new Error('Someone else changed this just now. Refresh and try again.');
        err.statusCode = 409;
        throw err;
      }
      if (settings[key] === undefined) delete next[key];
      else next[key] = settings[key];
    }
    return tx.tenant.update({ where: { id: tenantId }, data: { ...extra, settings: next } });
  });
}

/** Add one entry to the front of a settings list. Never conflicts, so public pages use it. */
async function prependToSettingsList(tenantId, key, item, max) {
  await masterPrisma.$transaction(async (tx) => {
    const settings = await lockSettings(tx, tenantId);
    const list = [item, ...asArray(settings[key])].slice(0, max);
    await tx.tenant.update({
      where: { id: tenantId },
      data: { settings: { ...settings, [key]: list } },
    });
  });
}

function asArray(v) {
  return Array.isArray(v) ? v : [];
}

module.exports = { newId, readTenantSettings, writeTenantSettings, prependToSettingsList, asArray };
