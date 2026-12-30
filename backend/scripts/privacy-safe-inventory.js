/**
 * Privacy-safe tenant inventory.
 * Prints counts only. Never prints student, parent, or staff personal data.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function countForTenant(tenantId) {
  const [
    students,
    parents,
    courses,
    batches,
    staff,
    attendance,
    instructorAttendance,
    payments,
    tasks,
    customRecords,
    documents,
    forms,
    workflows,
    customModules,
  ] = await Promise.all([
    prisma.student.count({ where: { tenantId } }),
    prisma.parent.count({ where: { tenantId } }),
    prisma.course.count({ where: { tenantId } }),
    prisma.batch.count({ where: { tenantId } }),
    prisma.instructor.count({ where: { tenantId } }),
    prisma.attendance.count({ where: { tenantId } }),
    prisma.instructorAttendance.count({ where: { tenantId } }),
    prisma.payment.count({ where: { tenantId } }),
    prisma.task.count({ where: { tenantId } }),
    prisma.record.count({ where: { tenantId } }),
    prisma.tenantDocument.count({ where: { tenantId } }),
    prisma.form.count({ where: { tenantId } }),
    prisma.workflow.count({ where: { tenantId } }),
    prisma.customModule.count({ where: { tenantId } }),
  ]);

  return {
    students,
    parents,
    courses,
    batches,
    staff,
    attendance,
    instructorAttendance,
    payments,
    tasks,
    customRecords,
    documents,
    forms,
    workflows,
    customModules,
  };
}

async function main() {
  const tenants = await prisma.tenant.findMany({
    select: { id: true, slug: true, status: true },
    orderBy: { createdAt: 'asc' },
  });

  const rows = [];
  for (const tenant of tenants) {
    rows.push({
      slug: tenant.slug,
      status: tenant.status,
      ...(await countForTenant(tenant.id)),
    });
  }

  const databaseStatuses = await prisma.databaseConnectionMetadata.groupBy({
    by: ['status'],
    _count: { _all: true },
  });

  const totals = rows.reduce((acc, row) => {
    for (const [key, value] of Object.entries(row)) {
      if (typeof value === 'number') acc[key] = (acc[key] || 0) + value;
    }
    return acc;
  }, {});

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        tenantCount: tenants.length,
        totals,
        tenants: rows,
        databaseStatuses: databaseStatuses.map((row) => ({
          status: row.status,
          count: row._count._all,
        })),
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
