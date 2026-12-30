const { prisma } = require('../config/db');
const { toApi, toApiList } = require('../utils/toApi');
const asyncHandler = require('../utils/asyncHandler');

const listCourses = asyncHandler(async (req, res) => {
  const rows = await prisma.course.findMany({
    where: { tenantId: req.tenantId },
    orderBy: { name: 'asc' },
  });
  res.json({ courses: toApiList(rows) });
});

const createCourse = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    res.status(400);
    throw new Error('Course name is required');
  }
  const course = await prisma.course.create({
    data: {
      tenantId: req.tenantId,
      name,
      subjects: Array.isArray(req.body.subjects)
        ? req.body.subjects
        : String(req.body.subjects || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      durationWeeks: Number(req.body.durationWeeks || 0),
      fee: Number(req.body.fee || 0),
      status: req.body.status === 'inactive' ? 'inactive' : 'active',
      notes: String(req.body.notes || ''),
    },
  });
  res.status(201).json({ course: toApi(course) });
});

const updateCourse = asyncHandler(async (req, res) => {
  const existing = await prisma.course.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
  });
  if (!existing) {
    res.status(404);
    throw new Error('Course not found');
  }
  const course = await prisma.course.update({
    where: { id: existing.id },
    data: {
      name: req.body.name != null ? String(req.body.name).trim() : existing.name,
      subjects: req.body.subjects != null
        ? Array.isArray(req.body.subjects)
          ? req.body.subjects
          : String(req.body.subjects)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
        : existing.subjects,
      durationWeeks: req.body.durationWeeks != null ? Number(req.body.durationWeeks) : existing.durationWeeks,
      fee: req.body.fee != null ? Number(req.body.fee) : existing.fee,
      status: req.body.status || existing.status,
      notes: req.body.notes != null ? String(req.body.notes) : existing.notes,
    },
  });
  res.json({ course: toApi(course) });
});

const deleteCourse = asyncHandler(async (req, res) => {
  const existing = await prisma.course.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
  });
  if (!existing) {
    res.status(404);
    throw new Error('Course not found');
  }
  await prisma.course.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

module.exports = { listCourses, createCourse, updateCourse, deleteCourse };
