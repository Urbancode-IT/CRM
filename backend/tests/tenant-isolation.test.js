const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

describe('tenant isolation on shared CRM tables', () => {
  let tenantA;
  let tenantB;
  let studentA;
  let studentB;

  before(async () => {
    tenantA = await prisma.tenant.create({
      data: { name: 'Isolation A', slug: `iso-a-${Date.now()}` },
    });
    tenantB = await prisma.tenant.create({
      data: { name: 'Isolation B', slug: `iso-b-${Date.now()}` },
    });
    studentA = await prisma.student.create({
      data: { tenantId: tenantA.id, name: 'Student A' },
    });
    studentB = await prisma.student.create({
      data: { tenantId: tenantB.id, name: 'Student B' },
    });
  });

  after(async () => {
    if (studentA) await prisma.student.deleteMany({ where: { tenantId: tenantA.id } });
    if (studentB) await prisma.student.deleteMany({ where: { tenantId: tenantB.id } });
    if (tenantA) await prisma.tenant.delete({ where: { id: tenantA.id } }).catch(() => {});
    if (tenantB) await prisma.tenant.delete({ where: { id: tenantB.id } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('does not return Tenant B student when querying as Tenant A', async () => {
    const leaked = await prisma.student.findFirst({
      where: { id: studentB.id, tenantId: tenantA.id },
    });
    assert.equal(leaked, null);
  });

  it('returns only Tenant A students for Tenant A scope', async () => {
    const rows = await prisma.student.findMany({ where: { tenantId: tenantA.id } });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].id, studentA.id);
  });
});

describe('secret store', () => {
  it('round-trips encrypted secrets without exposing plaintext format', () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_value_16';
    const { encryptSecret, decryptSecret } = require('../src/secrets/secretStore');
    const cipher = encryptSecret('super-secret-db-password');
    assert.notEqual(cipher, 'super-secret-db-password');
    assert.equal(decryptSecret(cipher), 'super-secret-db-password');
  });
});

describe('AI assistant guard', () => {
  it('rejects SQL-like questions', async () => {
    const { askAssistant } = require('../src/modules/ai/aiFeatures');
    await assert.rejects(() => askAssistant('tenant', 'SELECT * FROM Student'), /not allowed/);
  });
});
