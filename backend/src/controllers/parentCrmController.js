const { prisma } = require('../config/db');
const { toApi, toApiList } = require('../utils/toApi');
const asyncHandler = require('../utils/asyncHandler');
const { studentWhere } = require('../utils/studentQuery');

const text = (value) => String(value || '').trim();

/**
 * Create parents for students that have none yet. This runs on every list load,
 * so a student already linked to a parent of the same name never gets a second one.
 */
async function syncParentsFromStudents(tenantId) {
  const [students, parents] = await Promise.all([
    prisma.student.findMany({
      where: studentWhere({ tenantId }),
      select: { id: true, parentName: true, parentEmail: true, parentPhone: true },
    }),
    prisma.parent.findMany({ where: { tenantId }, include: { students: true } }),
  ]);
  for (const student of students) {
    const name = text(student.parentName);
    const phone = text(student.parentPhone);
    const email = text(student.parentEmail);
    if (!name && !phone && !email) continue;

    const linked = parents.filter((p) => p.students.some((link) => link.studentId === student.id));
    let parent =
      (phone && parents.find((p) => p.phone === phone)) ||
      (email && parents.find((p) => p.email === email)) ||
      linked.find((p) => (!phone && !email) || p.name.toLowerCase() === name.toLowerCase());
    if (!parent) {
      parent = await prisma.parent.create({
        data: { tenantId, name: name || 'Parent', email, phone },
      });
      parent.students = [];
      parents.push(parent);
    }
    if (linked.includes(parent)) continue;
    const link = await prisma.parentStudent.upsert({
      where: { parentId_studentId: { parentId: parent.id, studentId: student.id } },
      update: {},
      create: { parentId: parent.id, studentId: student.id },
    });
    parent.students.push(link);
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
    include: { students: true },
  });
  if (!existing) {
    res.status(404);
    throw new Error('Parent not found');
  }
  const contact = {
    name: req.body.name != null ? text(req.body.name) : existing.name,
    email: req.body.email != null ? text(req.body.email) : existing.email,
    phone: req.body.phone != null ? text(req.body.phone) : existing.phone,
  };
  if (!contact.name) {
    res.status(400);
    throw new Error('Parent name is required');
  }
  const parent = await prisma.parent.update({
    where: { id: existing.id },
    data: { ...contact, notes: req.body.notes != null ? String(req.body.notes) : existing.notes },
  });

  // Reminders and the parent portal read the copy on the student, so keep it in step.
  // A student with a different contact of their own is left alone.
  const students = await prisma.student.findMany({
    where: { tenantId: req.tenantId, id: { in: existing.students.map((s) => s.studentId) } },
    select: { id: true, parentName: true, parentEmail: true, parentPhone: true },
  });
  for (const student of students) {
    const data = {};
    if (text(student.parentName) === existing.name) data.parentName = contact.name;
    if (text(student.parentEmail) === existing.email) data.parentEmail = contact.email;
    if (text(student.parentPhone) === existing.phone) data.parentPhone = contact.phone;
    if (Object.keys(data).length) await prisma.student.update({ where: { id: student.id }, data });
  }
  res.json({ parent: toApi(parent) });
});

module.exports = { listParents, getParent, createParent, updateParent };
