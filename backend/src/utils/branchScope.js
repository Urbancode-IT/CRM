const { normalizeBranches } = require('../constants/systemExtras');

function branchesFromTenant(tenant) {
  const settings = tenant?.settings && typeof tenant.settings === 'object' ? tenant.settings : {};
  return normalizeBranches(settings.branches);
}

function getEntityBranchId(entity) {
  const cv = entity?.customValues;
  if (!cv || typeof cv !== 'object') return '';
  return String(cv.branchId || cv.branch_id || '').trim();
}

function withBranchId(customValues, branchId) {
  const base =
    customValues && typeof customValues === 'object' && !(customValues instanceof Map)
      ? { ...customValues }
      : {};
  if (branchId === undefined) return base;
  const id = String(branchId || '').trim();
  if (!id) {
    delete base.branchId;
    delete base.branch_id;
    return base;
  }
  base.branchId = id;
  return base;
}

/** Prisma JSON filter for customValues.branchId (Postgres). */
function branchJsonFilter(branchId) {
  const id = String(branchId || '').trim();
  if (!id) return null;
  if (id === 'unassigned') {
    return {
      OR: [
        { customValues: { equals: {} } },
        { customValues: { path: ['branchId'], equals: null } },
        // Prisma may not match missing path well — callers should post-filter unassigned
      ],
    };
  }
  return { customValues: { path: ['branchId'], equals: id } };
}

function filterByBranchId(rows, branchId) {
  const id = String(branchId || '').trim();
  if (!id) return rows;
  if (id === 'unassigned') {
    return rows.filter((r) => !getEntityBranchId(r));
  }
  return rows.filter((r) => getEntityBranchId(r) === id);
}

module.exports = {
  branchesFromTenant,
  getEntityBranchId,
  withBranchId,
  branchJsonFilter,
  filterByBranchId,
};
