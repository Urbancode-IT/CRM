const { prisma } = require('../config/db');
const { toApi, toApiList } = require('../utils/toApi');
const asyncHandler = require('../utils/asyncHandler');
const { studentWhere } = require('../utils/studentQuery');

async function syncParentsFromStudents(tenantId) {
  const students = await prisma.student.findMany({
    where: studentWhere({ tenantId }),
    select: { id: true, parentName: true, parentEmail: true, parentPhone: true },
  });
  for (const student of students) {
    const name = String(student.parentName || '').trim();
    const phone = String(student.parentPhone || '').trim();
    const email = String(student.parentEmail || '').trim();
    if (!name && !phone && !email) continue;
    let parent = null;
    if (phone) {
      parent = await prisma.parent.findFirst({ where: { tenantId, phone } });
    }
    if (!parent && email) {
      parent = await prisma.parent.findFirst({ where: { tenantId, email } });
    }
    if (!parent) {
      parent = await prisma.parent.create({
        data: { tenantId, name: name || 'Parent', email, phone },
      });
    }
    await prisma.parentStudent.upsert({
      where: { parentId_studentId: { parentId: parent.id, studentId: student.id } },
      update: {},
      create: { parentId: parent.id, studentId: student.id },
    });
  }
}

const listParents = asyncHandler(async (req, res) => {
  await syncParentsFromStudents(req.tenantId);
  const parents = await prisma.parent.findMany({
    where: { tenantId: req.tenantId },
    include: { students: true },
    orderBy: { name: 'asc' },
  });
  const studentIds = [...new Set(parents.flatMap((p) => p.students.map((s) => s.studentId)))];
  const students = studentIds.length
    ? await prisma.student.findMany({
        where: { tenantId: req.tenantId, id: { in: studentIds } },
        select: { id: true, name: true, grade: true, status: true },
      })
    : [];
  const byId = Object.fromEntries(students.map((s) => [s.id, s]));
  res.json({
    parents: parents.map((parent) => ({
      ...toApi(parent),
      linkedStudents: parent.students.map((link) => byId[link.studentId]).filter(Boolean),
    })),
  });
});

const getParent = asyncHandler(async (req, res) => {
  const parent = await prisma.parent.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
    include: { students: true },
  });
  if (!parent) {
    res.status(404);
    throw new Error('Parent not found');
  }
  const students = await prisma.student.findMany({
    where: { tenantId: req.tenantId, id: { in: parent.students.map((s) => s.studentId) } },
  });
  res.json({ parent: { ...toApi(parent), linkedStudents: toApiList(students) } });
});

const createParent = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    res.status(400);
    throw new Error('Parent name is required');
  }
  const parent = await prisma.parent.create({
    data: {
      tenantId: req.tenantId,
      name,
      email: String(req.body.email || '').trim(),
      phone: String(req.body.phone || '').trim(),
      notes: String(req.body.notes || ''),
    },
  });
  const studentIds = Array.isArray(req.body.studentIds) ? req.body.studentIds.map(String) : [];
  for (const studentId of studentIds) {
    const student = await prisma.student.findFirst({
      where: studentWhere({ id: studentId, tenantId: req.tenantId }),
      select: { id: true },
    });
    if (!student) continue;
    await prisma.parentStudent.upsert({
      where: { parentId_studentId: { parentId: parent.id, studentId: student.id } },
      update: {},
      create: { parentId: parent.id, studentId: student.id },
    });
  }
  res.status(201).json({ parent: toApi(parent) });
});

const updateParent = asyncHandler(async (req, res) => {
  const existing = await prisma.parent.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
  });
  if (!existing) {
    res.status(404);
    throw new Error('Parent not found');
  }
  const parent = await prisma.parent.update({
    where: { id: existing.id },
    data: {
      name: req.body.name != null ? String(req.body.name).trim() : existing.name,
      email: req.body.email != null ? String(req.body.email).trim() : existing.email,
      phone: req.body.phone != null ? String(req.body.phone).trim() : existing.phone,
      notes: req.body.notes != null ? String(req.body.notes) : existing.notes,
    },
  });
  res.json({ parent: toApi(parent) });
});

module.exports = { listParents, getParent, createParent, updateParent };
