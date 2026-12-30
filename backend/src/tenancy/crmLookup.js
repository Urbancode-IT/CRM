const { masterPrisma } = require('../config/db');
const { getTenantPrisma } = require('../integrations/database/databaseManager');

async function listDedicatedTenantIds() {
  const rows = await masterPrisma.databaseConnectionMetadata.findMany({
    where: { status: 'connected' },
    select: { tenantId: true },
  });
  return rows.map((row) => row.tenantId);
}

async function findStudentsAcrossTenants(where, options = {}) {
  const dedicatedIds = await listDedicatedTenantIds();
  const sharedWhere = dedicatedIds.length
    ? { AND: [where, { tenantId: { notIn: dedicatedIds } }] }
    : where;
  const found = await masterPrisma.student.findMany({
    where: sharedWhere,
    ...options,
  });

  for (const tenantId of dedicatedIds) {
    try {
      const { prisma } = await getTenantPrisma(tenantId);
      const rows = await prisma.student.findMany({
        where: { AND: [where, { tenantId }] },
        ...options,
      });
      found.push(...rows);
    } catch (err) {
      if (err.statusCode === 503) continue;
      throw err;
    }
  }
  return found;
}

async function findPublicForm(token) {
  const dedicatedIds = await listDedicatedTenantIds();
  const shared = await masterPrisma.form.findFirst({
    where: {
      publicToken: String(token),
      allowPublic: true,
      status: 'published',
      ...(dedicatedIds.length ? { tenantId: { notIn: dedicatedIds } } : {}),
    },
  });
  if (shared) return shared;
  for (const tenantId of dedicatedIds) {
    try {
      const { prisma } = await getTenantPrisma(tenantId);
      const form = await prisma.form.findFirst({
        where: {
          publicToken: String(token),
          allowPublic: true,
          status: 'published',
          tenantId,
        },
      });
      if (form) return form;
    } catch (err) {
      if (err.statusCode === 503) continue;
      throw err;
    }
  }
  return null;
}

module.exports = { findStudentsAcrossTenants, findPublicForm, listDedicatedTenantIds };
