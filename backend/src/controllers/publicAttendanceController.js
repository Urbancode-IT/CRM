const { prisma, masterPrisma } = require('../config/db');
const { attachResolvedTenant } = require('../middleware/tenantDatabase');
const { toApi, toApiList } = require('../utils/toApi');
const asyncHandler = require('../utils/asyncHandler');
const {
  verifyDayCheckInToken,
  verifyStudentCheckInToken,
} = require('../services/attendanceQrService');

function dayStart(dateStr) {
  const start = new Date(dateStr);
  start.setHours(0, 0, 0, 0);
  return start;
}

function decodeToken(token) {
  try {
    return { kind: 'day', ...verifyDayCheckInToken(token) };
  } catch {
    return { kind: 'student', ...verifyStudentCheckInToken(token) };
  }
}

const previewCheckIn = asyncHandler(async (req, res) => {
  const token = String(req.query.token || req.body.token || '');
  if (!token) {
    res.status(400);
    throw new Error('Check-in token required');
  }

  let payload;
  try {
    payload = decodeToken(token);
  } catch {
    res.status(401);
    throw new Error('Check-in link expired or invalid');
  }

  const today = new Date().toISOString().slice(0, 10);
  if (payload.date !== today) {
    res.status(400);
    throw new Error(`This QR is for ${payload.date}. Generate a fresh QR for today.`);
  }

  await attachResolvedTenant(req, payload.tenantId);

  const tenant = await masterPrisma.tenant.findUnique({
    where: { id: payload.tenantId },
    select: { id: true, name: true, status: true },
  });
  if (!tenant || tenant.status === 'suspended') {
    res.status(404);
    throw new Error('Centre not found');
  }

  if (payload.kind === 'student') {
    const student = await prisma.student.findFirst({
      where: { id: payload.studentId, tenantId: payload.tenantId, deletedAt: null },
      select: { id: true, name: true, grade: true, batch: true, status: true },
    });
    if (!student || student.status !== 'active') {
      res.status(404);
      throw new Error('Student not found');
    }
    return res.json({
      mode: 'student',
      date: payload.date,
      tenant: { id: tenant.id, name: tenant.name },
      students: toApiList([student]),
    });
  }

  const students = await prisma.student.findMany({
    where: { tenantId: payload.tenantId, status: 'active', deletedAt: null },
    select: { id: true, name: true, grade: true, batch: true },
    orderBy: { name: 'asc' },
    take: 500,
  });

  res.json({
    mode: 'day',
    date: payload.date,
    tenant: { id: tenant.id, name: tenant.name },
    students: toApiList(students),
  });
});

const submitCheckIn = asyncHandler(async (req, res) => {
  const token = String(req.body.token || '');
  const studentId = String(req.body.studentId || '');
  if (!token || !studentId) {
    res.status(400);
    throw new Error('token and studentId are required');
  }

  let payload;
  try {
    payload = decodeToken(token);
  } catch {
    res.status(401);
    throw new Error('Check-in link expired or invalid');
  }

  const today = new Date().toISOString().slice(0, 10);
  if (payload.date !== today) {
    res.status(400);
    throw new Error(`This QR is for ${payload.date}. Ask staff for today's QR.`);
  }
  if (payload.kind === 'student' && payload.studentId !== studentId) {
    res.status(403);
    throw new Error('This QR is for a different student');
  }

  await attachResolvedTenant(req, payload.tenantId);

  const student = await prisma.student.findFirst({
    where: {
      id: studentId,
      tenantId: payload.tenantId,
      status: 'active',
      deletedAt: null,
    },
  });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }

  const date = dayStart(payload.date);
  const record = await prisma.attendance.upsert({
    where: {
      tenantId_studentId_date: {
        tenantId: payload.tenantId,
        studentId: student.id,
        date,
      },
    },
    create: {
      tenantId: payload.tenantId,
      studentId: student.id,
      date,
      status: 'present',
      remarks: 'QR check-in',
      markedBy: 'qr',
      autoMarked: false,
    },
    update: {
      status: 'present',
      remarks: 'QR check-in',
      markedBy: 'qr',
      autoMarked: false,
    },
  });

  res.json({
    ok: true,
    message: `${student.name} marked present`,
    attendance: toApi(record),
  });
});

module.exports = { previewCheckIn, submitCheckIn };
