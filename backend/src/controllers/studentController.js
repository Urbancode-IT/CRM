const { prisma, masterPrisma } = require('../config/db');
const { toApi, toApiList } = require('../utils/toApi');
const { studentWhere } = require('../utils/studentQuery');
const asyncHandler = require('../utils/asyncHandler');
const pick = require('../utils/pick');
const { writeAudit } = require('../utils/audit');
const { assertWithinLimit } = require('../services/planLimits');
const { runWorkflows } = require('../services/workflowService');

const STUDENT_FIELDS = [
  'name',
  'email',
  'phone',
  'parentName',
  'parentEmail',
  'parentPhone',
  'subjects',
  'grade',
  'batch',
  'batchRef',
  'batchRefId',
  'joinDate',
  'monthlyFee',
  'status',
  'notes',
  'customValues',
];

/** Coerce request payload into Prisma-compatible student data. */
function normalizeStudentData(data) {
  const out = { ...data };
  if (out.batchRef !== undefined && out.batchRefId === undefined) {
    out.batchRefId =
      out.batchRef && typeof out.batchRef === 'object'
        ? out.batchRef.id || out.batchRef._id || null
        : out.batchRef || null;
    delete out.batchRef;
  }
  if (out.batchRefId === '') out.batchRefId = null;
  if (out.joinDate !== undefined) {
    if (out.joinDate === null || out.joinDate === '') delete out.joinDate;
    else out.joinDate = new Date(out.joinDate);
  }
  if (out.monthlyFee !== undefined) out.monthlyFee = Number(out.monthlyFee) || 0;
  if (out.subjects !== undefined && !Array.isArray(out.subjects)) {
    out.subjects =
      typeof out.subjects === 'string'
        ? out.subjects.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
  }
  if (out.customValues !== undefined) {
    if (out.customValues instanceof Map) out.customValues = Object.fromEntries(out.customValues);
    else if (out.customValues === null || typeof out.customValues !== 'object') out.customValues = {};
  }
  return out;
}

function scopedStudentWhere(req, extra = {}) {
  const scope = req.instructorScope?.studentFilter;
  return studentWhere({
    ...extra,
    tenantId: req.tenantId,
    // AND keeps instructor scope intact even when extra filters share keys (e.g. id).
    ...(scope ? { AND: [scope] } : {}),
  });
}

/** A batch id from another business must not be linked, even though ids are hard to guess. */
async function assertBatchInTenant(req, res, batchRefId) {
  if (!batchRefId) return;
  const batch = await prisma.batch.findFirst({
    where: { id: String(batchRefId), tenantId: req.tenantId },
    select: { id: true },
  });
  if (!batch) {
    res.status(400);
    throw new Error('Batch not found in this workspace');
  }
}

const getStudents = asyncHandler(async (req, res) => {
  const { status, search, batch, page, limit, sort, order, branchId } = req.query;
  const { branchJsonFilter, filterByBranchId } = require('../utils/branchScope');
  const extra = {};
  if (status) extra.status = status;
  if (batch) extra.batch = String(batch);
  if (search) {
    const q = String(search).trim();
    extra.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
      { parentName: { contains: q, mode: 'insensitive' } },
      { parentPhone: { contains: q, mode: 'insensitive' } },
    ];
  }
  const branchFilter = branchJsonFilter(branchId);
  if (branchFilter && String(branchId) !== 'unassigned') {
    Object.assign(extra, branchFilter);
  }

  const sortKey = ['name', 'grade', 'batch', 'monthlyFee', 'status', 'createdAt'].includes(String(sort))
    ? String(sort)
    : 'name';
  const sortDir = String(order).toLowerCase() === 'desc' ? 'desc' : 'asc';
  const where = scopedStudentWhere(req, extra);

  if (page != null || limit != null) {
    const pageNum = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 25));
    let [total, students] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where,
        orderBy: { [sortKey]: sortDir },
        skip: (pageNum - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    if (String(branchId) === 'unassigned') {
      students = filterByBranchId(students, 'unassigned');
      total = students.length;
    }
    return res.json({
      items: toApiList(students),
      total,
      page: pageNum,
      limit: pageSize,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    });
  }

  let students = await prisma.student.findMany({
    where,
    orderBy: { [sortKey]: sortDir },
  });
  if (branchId) students = filterByBranchId(students, branchId);
  res.json(toApiList(students));
});

const IMPORT_FIELDS = [
  'name',
  'email',
  'phone',
  'parentName',
  'parentEmail',
  'parentPhone',
  'subjects',
  'grade',
  'batch',
  'monthlyFee',
  'status',
  'notes',
];

function normalizeImportRow(row = {}) {
  const data = {};
  for (const key of IMPORT_FIELDS) {
    if (row[key] === undefined || row[key] === null || row[key] === '') continue;
    data[key] = row[key];
  }
  if (!data.name || !String(data.name).trim()) return null;
  return normalizeStudentData(data);
}

const importStudents = asyncHandler(async (req, res) => {
  const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
  const dryRun = Boolean(req.body.dryRun);
  if (!rows.length) {
    res.status(400);
    throw new Error('No rows to import');
  }
  if (rows.length > 500) {
    res.status(400);
    throw new Error('Import is limited to 500 rows at a time');
  }

  const prepared = [];
  const errors = [];
  rows.forEach((row, index) => {
    const data = normalizeImportRow(row);
    if (!data) {
      errors.push({ row: index + 1, message: 'Name is required' });
      return;
    }
    if (data.status && !['active', 'inactive'].includes(data.status)) {
      data.status = 'active';
    }
    prepared.push({ row: index + 1, data });
  });

  if (dryRun) {
    return res.json({
      ok: true,
      dryRun: true,
      valid: prepared.length,
      invalid: errors.length,
      errors: errors.slice(0, 50),
    });
  }

  await assertWithinLimit(req.tenantId, 'students', { extra: prepared.length });

  const created = [];
  for (const item of prepared) {
    try {
      const student = await prisma.student.create({
        data: { ...item.data, tenantId: req.tenantId },
      });
      created.push(student.id);
      await runWorkflows({
        tenantId: req.tenantId,
        systemKey: 'students',
        trigger: 'create',
        record: toApi(student),
        user: req.user,
      });
    } catch (err) {
      errors.push({ row: item.row, message: err.message || 'Could not create student' });
    }
  }

  await writeAudit({
    tenantId: req.tenantId,
    userId: req.user.id,
    action: 'student.import',
    entityType: 'Student',
    entityId: '',
    meta: { created: created.length, failed: errors.length },
  });

  res.status(201).json({
    ok: true,
    created: created.length,
    failed: errors.length,
    errors: errors.slice(0, 50),
  });
});

const getStudent = asyncHandler(async (req, res) => {
  const student = await prisma.student.findFirst({
    where: scopedStudentWhere(req, { id: req.params.id }),
  });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }
  res.json(toApi(student));
});

const createStudent = asyncHandler(async (req, res) => {
  await assertWithinLimit(req.tenantId, 'students');
  const data = normalizeStudentData(pick(req.body, STUDENT_FIELDS));
  await assertBatchInTenant(req, res, data.batchRefId);
  const student = await prisma.student.create({
    data: { ...data, tenantId: req.tenantId },
  });
  await writeAudit({
    tenantId: req.tenantId,
    userId: req.user.id,
    action: 'student.create',
    entityType: 'Student',
    entityId: student.id,
  });
  await runWorkflows({
    tenantId: req.tenantId,
    systemKey: 'students',
    trigger: 'create',
    record: toApi(student),
    user: req.user,
  });
  res.status(201).json(toApi(student));
});

const updateStudent = asyncHandler(async (req, res) => {
  const data = normalizeStudentData(pick(req.body, STUDENT_FIELDS));
  await assertBatchInTenant(req, res, data.batchRefId);
  const existing = await prisma.student.findFirst({
    where: scopedStudentWhere(req, { id: req.params.id }),
    select: { id: true },
  });
  if (!existing) {
    res.status(404);
    throw new Error('Student not found');
  }
  const student = await prisma.student.update({
    where: { id: existing.id },
    data,
  });
  await writeAudit({
    tenantId: req.tenantId,
    userId: req.user.id,
    action: 'student.update',
    entityType: 'Student',
    entityId: student.id,
  });
  await runWorkflows({
    tenantId: req.tenantId,
    systemKey: 'students',
    trigger: 'update',
    record: toApi(student),
    user: req.user,
  });
  res.json(toApi(student));
});

const deleteStudent = asyncHandler(async (req, res) => {
  const student = await prisma.student.findFirst({
    where: studentWhere({ id: req.params.id, tenantId: req.tenantId }),
  });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }

  await prisma.student.update({
    where: { id: student.id },
    data: { deletedAt: new Date(), deletedById: req.user.id },
  });

  await writeAudit({
    tenantId: req.tenantId,
    userId: req.user.id,
    action: 'student.trash',
    entityType: 'Student',
    entityId: student.id,
  });
  await runWorkflows({
    tenantId: req.tenantId,
    systemKey: 'students',
    trigger: 'delete',
    record: { _id: student.id, id: student.id, name: student.name },
    user: req.user,
  });

  res.json({ message: 'Student moved to recycle bin' });
});

/** Siblings / family mates sharing parent phone or email. */
const getStudentFamily = asyncHandler(async (req, res) => {
  const { familyKeyFromStudent, familyLabelFromStudent } = require('../utils/familyKey');
  const student = await prisma.student.findFirst({
    where: scopedStudentWhere(req, { id: req.params.id }),
  });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }

  const key = familyKeyFromStudent(student);
  const or = [];
  if (student.parentPhone) or.push({ parentPhone: student.parentPhone });
  if (student.parentEmail) or.push({ parentEmail: student.parentEmail });
  if (!or.length) {
    return res.json({
      familyKey: key,
      label: familyLabelFromStudent(student),
      students: [toApi(student)],
      unpaidTotal: 0,
    });
  }

  const siblings = await prisma.student.findMany({
    where: studentWhere({
      tenantId: req.tenantId,
      OR: or,
      deletedAt: null,
    }),
    select: {
      id: true,
      name: true,
      grade: true,
      batch: true,
      monthlyFee: true,
      status: true,
      parentName: true,
      parentPhone: true,
      parentEmail: true,
    },
    orderBy: { name: 'asc' },
  });

  const unpaid = await prisma.payment.findMany({
    where: {
      tenantId: req.tenantId,
      studentId: { in: siblings.map((s) => s.id) },
      status: { in: ['pending', 'partial', 'overdue'] },
    },
    select: { amount: true, paidAmount: true, studentId: true, id: true },
  });

  res.json({
    familyKey: key,
    label: familyLabelFromStudent(student),
    students: toApiList(siblings),
    paymentIds: unpaid.map((p) => p.id),
    unpaidTotal: unpaid.reduce((sum, p) => sum + Number(p.amount || 0) - Number(p.paidAmount || 0), 0),
  });
});

const downloadCertificate = asyncHandler(async (req, res) => {
  const { buildCertificatePdf } = require('../utils/certificatePdf');
  const student = await prisma.student.findFirst({
    where: scopedStudentWhere(req, { id: req.params.id }),
  });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }
  const tenant = await masterPrisma.tenant.findUnique({
    where: { id: req.tenantId },
    select: { name: true },
  });
  const pdf = await buildCertificatePdf({
    workspace: tenant?.name || 'User',
    studentName: student.name,
    course: req.query.course || student.subjects?.[0] || '',
    grade: student.grade,
    batch: student.batch,
    issuedOn: new Date(),
    certificateId: student.id,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="certificate-${student.name || 'student'}.pdf"`
  );
  res.send(pdf);
});

const downloadIdCard = asyncHandler(async (req, res) => {
  const { buildIdCardPdf } = require('../utils/idCardPdf');
  const student = await prisma.student.findFirst({
    where: scopedStudentWhere(req, { id: req.params.id }),
  });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }
  const tenant = await masterPrisma.tenant.findUnique({
    where: { id: req.tenantId },
    select: { name: true },
  });
  const pdf = await buildIdCardPdf({
    workspace: tenant?.name || 'User',
    studentName: student.name,
    grade: student.grade,
    batch: student.batch,
    parentPhone: student.parentPhone,
    studentId: student.id,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="id-card-${student.name || 'student'}.pdf"`
  );
  res.send(pdf);
});

module.exports = {
  getStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
  importStudents,
  getStudentFamily,
  downloadCertificate,
  downloadIdCard,
};
