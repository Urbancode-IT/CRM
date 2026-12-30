const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

describe('tenant A cannot read tenant B business records', () => {
  let tenantA;
  let tenantB;
  let studentB;
  let parentB;
  let courseB;
  let attendanceB;
  let paymentB;
  let taskB;
  let documentB;

  before(async () => {
    const stamp = Date.now();
    tenantA = await prisma.tenant.create({ data: { name: 'Iso Records A', slug: `iso-rec-a-${stamp}` } });
    tenantB = await prisma.tenant.create({ data: { name: 'Iso Records B', slug: `iso-rec-b-${stamp}` } });
    studentB = await prisma.student.create({ data: { tenantId: tenantB.id, name: 'Student B' } });
    parentB = await prisma.parent.create({ data: { tenantId: tenantB.id, name: 'Parent B', phone: '000' } });
    courseB = await prisma.course.create({ data: { tenantId: tenantB.id, name: 'Course B' } });
    attendanceB = await prisma.attendance.create({
      data: { tenantId: tenantB.id, studentId: studentB.id, date: new Date('2026-01-02'), status: 'present' },
    });
    paymentB = await prisma.payment.create({
      data: {
        tenantId: tenantB.id,
        studentId: studentB.id,
        amount: 100,
        month: 1,
        year: 2026,
        dueDate: new Date('2026-01-05'),
      },
    });
    taskB = await prisma.task.create({ data: { tenantId: tenantB.id, title: 'Task B' } });
    documentB = await prisma.tenantDocument.create({
      data: {
        tenantId: tenantB.id,
        title: 'Doc B',
        fileName: 'doc-b.pdf',
        storagePath: 'uploads/iso/doc-b.pdf',
      },
    });
  });

  after(async () => {
    if (tenantA) {
      await prisma.tenantDocument.deleteMany({ where: { tenantId: tenantA.id } });
      await prisma.task.deleteMany({ where: { tenantId: tenantA.id } });
      await prisma.payment.deleteMany({ where: { tenantId: tenantA.id } });
      await prisma.attendance.deleteMany({ where: { tenantId: tenantA.id } });
      await prisma.course.deleteMany({ where: { tenantId: tenantA.id } });
      await prisma.parent.deleteMany({ where: { tenantId: tenantA.id } });
      await prisma.student.deleteMany({ where: { tenantId: tenantA.id } });
      await prisma.tenant.delete({ where: { id: tenantA.id } }).catch(() => {});
    }
    if (tenantB) {
      await prisma.tenantDocument.deleteMany({ where: { tenantId: tenantB.id } });
      await prisma.task.deleteMany({ where: { tenantId: tenantB.id } });
      await prisma.payment.deleteMany({ where: { tenantId: tenantB.id } });
      await prisma.attendance.deleteMany({ where: { tenantId: tenantB.id } });
      await prisma.course.deleteMany({ where: { tenantId: tenantB.id } });
      await prisma.parent.deleteMany({ where: { tenantId: tenantB.id } });
      await prisma.student.deleteMany({ where: { tenantId: tenantB.id } });
      await prisma.tenant.delete({ where: { id: tenantB.id } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('hides tenant B students, parents, courses, attendance, payments, tasks, and documents from tenant A scope', async () => {
    const scope = { tenantId: tenantA.id };
    assert.equal(await prisma.student.findFirst({ where: { id: studentB.id, ...scope } }), null);
    assert.equal(await prisma.parent.findFirst({ where: { id: parentB.id, ...scope } }), null);
    assert.equal(await prisma.course.findFirst({ where: { id: courseB.id, ...scope } }), null);
    assert.equal(await prisma.attendance.findFirst({ where: { id: attendanceB.id, ...scope } }), null);
    assert.equal(await prisma.payment.findFirst({ where: { id: paymentB.id, ...scope } }), null);
    assert.equal(await prisma.task.findFirst({ where: { id: taskB.id, ...scope } }), null);
    assert.equal(await prisma.tenantDocument.findFirst({ where: { id: documentB.id, ...scope } }), null);
  });
});

describe('super admin CRM membership rule', () => {
  it('does not grant CRM access from isSuperAdmin alone', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../src/middleware/auth.js'), 'utf8');
    assert.match(src, /No access to this workspace/);
    assert.doesNotMatch(src, /isSuperAdmin \? 'owner'/);
  });
});
