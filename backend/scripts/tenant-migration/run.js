/**
 * Tenant-by-tenant migration helper.
 * Default is dry-run. Execute is refused unless approval gates are set.
 * Never truncates or deletes shared-database rows.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const TABLES = [
  'instructor',
  'batch',
  'course',
  'student',
  'parent',
  'attendance',
  'instructorAttendance',
  'payment',
  'task',
  'customModule',
  'customField',
  'record',
  'form',
  'workflow',
  'module',
  'tenantDocument',
];

function arg(name, fallback = '') {
  const idx = process.argv.indexOf(name);
  if (idx === -1) return fallback;
  return process.argv[idx + 1] || fallback;
}

function hasFlag(name) {
  return process.argv.includes(name);
}

async function inventory(prisma, tenantId) {
  const counts = {};
  for (const model of TABLES) {
    counts[model] = await prisma[model].count({ where: { tenantId } });
  }
  counts.parentStudent = await prisma.parentStudent.count({
    where: { parent: { tenantId } },
  });
  return counts;
}

async function exportTenant(prisma, tenant) {
  const payload = {
    exportedAt: new Date().toISOString(),
    tenant: {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      businessCategory: tenant.businessCategory,
      branding: tenant.branding,
      settings: tenant.settings,
      status: tenant.status,
      trialEndsAt: tenant.trialEndsAt,
    },
    rows: {},
  };

  for (const model of TABLES) {
    payload.rows[model] = await prisma[model].findMany({ where: { tenantId: tenant.id } });
  }
  payload.rows.parentStudent = await prisma.parentStudent.findMany({
    where: { parent: { tenantId: tenant.id } },
  });
  return payload;
}

async function main() {
  const slug = arg('--tenant-slug');
  if (!slug) throw new Error('Pass --tenant-slug');

  const execute = hasFlag('--execute');
  const confirm = hasFlag('--confirm-cutover');
  const prisma = new PrismaClient();

  try {
    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) throw new Error('Tenant not found');

    const counts = await inventory(prisma, tenant.id);
    const report = {
      mode: execute ? 'execute' : 'dry-run',
      tenantSlug: tenant.slug,
      counts,
      sharedRowsWillBeKept: true,
      trafficSwitch: false,
    };

    if (!execute) {
      console.log(JSON.stringify(report, null, 2));
      return;
    }

    if (process.env.TENANT_MIGRATION_APPROVED !== 'yes') {
      throw new Error('Refusing execute: set TENANT_MIGRATION_APPROVED=yes after explicit approval');
    }
    if (process.env.TENANT_MIGRATION_BACKUP_VERIFIED !== 'yes') {
      throw new Error('Refusing execute: set TENANT_MIGRATION_BACKUP_VERIFIED=yes after restore verification');
    }
    if (!confirm) {
      throw new Error('Refusing execute: pass --confirm-cutover');
    }

    const outDir = path.join(__dirname, '..', '..', 'var', 'tenant-migrations');
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, `${tenant.slug}-${Date.now()}.json`);
    const payload = await exportTenant(prisma, tenant);
    fs.writeFileSync(outFile, JSON.stringify(payload), { flag: 'wx' });

    report.exportFile = outFile;
    report.note =
      'Export written. Import/cutover is not performed by this script until a destination URL is supplied in a later approved run.';
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
