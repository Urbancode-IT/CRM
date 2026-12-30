const { prisma, masterPrisma } = require('../config/db');
const { findStudentsAcrossTenants } = require('../tenancy/crmLookup');
const { attachResolvedTenant } = require('../middleware/tenantDatabase');
const { toApiList } = require('../utils/toApi');
const { featureOn } = require('../services/tenantPrefs');
const { studentWhere } = require('../utils/studentQuery');
const asyncHandler = require('../utils/asyncHandler');
const emailService = require('../services/emailService');
const messagingService = require('../services/messagingService');
const { generateOtpCode, hashCode, consumeOtpChallenge } = require('../utils/otp');
const { generateParentToken, verifyParentToken } = require('../utils/generateToken');

function parentPortalOpen(tenant) {
  return (
    Boolean(tenant) &&
    !['suspended', 'cancelled'].includes(tenant.status) &&
    tenant.settings?.parentPortal?.enabled !== false &&
    featureOn(tenant.settings, 'parent_portal')
  );
}

const requestAccess = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '')
    .toLowerCase()
    .trim();
  const phone = String(req.body.phone || '').trim();
  if (!email && !phone) {
    res.status(400);
    throw new Error('Parent email or phone is required');
  }

  const extra = { status: 'active' };
  if (email) extra.parentEmail = email;
  if (phone) extra.parentPhone = phone;

  const found = await findStudentsAcrossTenants(studentWhere(extra), { take: 50 });
  const tenants = await masterPrisma.tenant.findMany({
    where: { id: { in: [...new Set(found.map((s) => s.tenantId))] } },
    select: { id: true, status: true, settings: true },
  });
  const open = new Set(tenants.filter(parentPortalOpen).map((t) => t.id));
  const students = found.filter((s) => open.has(s.tenantId));
  if (!students.length) {
    res.status(404);
    throw new Error('No students found for this parent contact');
  }

  const code = generateOtpCode();
  const destination = email || messagingService.normalizePhone(phone);
  await masterPrisma.otpChallenge.create({
    data: {
      channel: email ? 'email' : 'sms',
      destination,
      purpose: 'parent_login',
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      meta: {
        studentIds: students.map((s) => String(s.id)),
        tenantId: String(students[0].tenantId),
        parentEmail: email || students[0].parentEmail || '',
      },
    },
  });

  const client = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  const loginUrl = `${client}/parent?email=${encodeURIComponent(email || '')}`;

  if (email) {
    await emailService.sendParentMagicEmail(email, {
      tenantId: students[0].tenantId,
      studentName: students.map((s) => s.name).join(', '),
      loginUrl,
      code,
    });
  }
  if (phone) {
    const tenantRow = await masterPrisma.tenant.findUnique({
      where: { id: students[0].tenantId },
      select: { settings: true },
    });
    const tenantSettings = tenantRow?.settings || {};
    await messagingService.sendWhatsApp({
      to: phone,
      body: `Tusion parent code: ${code}. Valid 10 minutes.`,
      tenantSettings,
    });
    await messagingService.sendSms({
      to: phone,
      body: `Tusion parent code: ${code}`,
      tenantSettings,
    });
  }

  // Never return access codes in API responses — they belong only in SMS/email.
  res.json({
    ok: true,
    message: 'Access code sent',
  });
});

const verifyAccess = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '')
    .toLowerCase()
    .trim();
  const phone = String(req.body.phone || '').trim();
  const code = String(req.body.code || '').trim();
  const destination = email || messagingService.normalizePhone(phone);

  const challenge = await consumeOtpChallenge({
    destination,
    purpose: 'parent_login',
    code,
    expiredMessage: 'Code expired. Request a new one.',
    invalidMessage: 'Invalid code',
  });

  const meta = challenge.meta || {};
  const studentIds = meta.studentIds || [];
  const token = generateParentToken({
    parentEmail: meta.parentEmail || email,
    tenantId: meta.tenantId,
    studentIds,
  });

  if (meta.tenantId) await attachResolvedTenant(req, meta.tenantId);

  const students = await prisma.student.findMany({
    where: studentWhere({ id: { in: studentIds }, tenantId: meta.tenantId }),
    select: {
      id: true,
      name: true,
      grade: true,
      batch: true,
      monthlyFee: true,
      status: true,
      parentName: true,
    },
  });

  res.json({ token, students: toApiList(students) });
});

function parentAuth(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.query.token;
  if (!token) {
    const err = new Error('Parent token required');
    err.statusCode = 401;
    throw err;
  }
  return verifyParentToken(token);
}

const parentDashboard = asyncHandler(async (req, res) => {
  const decoded = parentAuth(req);
  const studentIds = decoded.studentIds || [];
  if (decoded.tenantId) await attachResolvedTenant(req, decoded.tenantId);
  const tenant = decoded.tenantId
    ? await masterPrisma.tenant.findUnique({
        where: { id: String(decoded.tenantId) },
        select: { id: true, name: true, status: true, settings: true },
      })
    : null;
  if (!parentPortalOpen(tenant)) {
    res.status(403);
    throw new Error('The parent portal is not available for this centre');
  }
  const showFees = tenant.settings?.parentPortal?.showFees !== false;
  const showAttendance = tenant.settings?.parentPortal?.showAttendance !== false;
  const students = await prisma.student.findMany({
    where: studentWhere({ id: { in: studentIds }, tenantId: decoded.tenantId }),
    select: {
      id: true,
      name: true,
      grade: true,
      batch: true,
      monthlyFee: showFees,
      status: true,
      parentName: true,
    },
  });
  const payments = !showFees ? [] : await prisma.payment.findMany({
    where: { tenantId: tenant.id, studentId: { in: studentIds } },
    select: {
      id: true,
      studentId: true,
      amount: true,
      paidAmount: true,
      month: true,
      year: true,
      status: true,
      paidDate: true,
      dueDate: true,
      method: true,
    },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
    take: 50,
  });
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const attendance = !showAttendance ? [] : await prisma.attendance.findMany({
    where: {
      tenantId: tenant.id,
      studentId: { in: studentIds },
      date: { gte: since },
    },
    select: {
      id: true,
      studentId: true,
      date: true,
      status: true,
    },
    orderBy: { date: 'desc' },
  });

  const feeSettings =
    tenant?.settings && typeof tenant.settings === 'object' ? tenant.settings.feeCollection || {} : {};
  const upiId = String(feeSettings.upiId || feeSettings.upiVpa || '').trim();
  const payeeName = String(feeSettings.payeeName || tenant?.name || 'Centre').trim();
  const unpaidTotal = payments
    .filter((p) => p.status !== 'paid')
    .reduce((sum, p) => sum + Number(p.amount || 0) - Number(p.paidAmount || 0), 0);
  const { buildUpiPayUrl } = require('../utils/upiLink');
  const familyUpiUrl =
    upiId && unpaidTotal > 0
      ? buildUpiPayUrl({
          vpa: upiId,
          payeeName,
          amount: unpaidTotal,
          note: `Family fees · ${tenant?.name || 'Centre'}`,
        })
      : '';

  const settings = tenant?.settings && typeof tenant.settings === 'object' ? tenant.settings : {};
  const showAnnouncements = settings.parentPortal?.showAnnouncements !== false;
  const announcements = showAnnouncements
    ? (Array.isArray(settings.announcements) ? settings.announcements : [])
        .filter((a) => a.active !== false)
        .slice(0, 10)
        .map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          createdAt: a.createdAt,
        }))
    : [];
  const onlineClasses = (Array.isArray(settings.onlineClasses) ? settings.onlineClasses : []).slice(0, 20);
  const homework = (Array.isArray(settings.homework) ? settings.homework : [])
    .filter((h) => h.active !== false)
    .slice(0, 20)
    .map((h) => ({
      id: h.id,
      title: h.title,
      body: h.body,
      batch: h.batch,
      dueDate: h.dueDate,
      createdAt: h.createdAt,
    }));
  const timetable = (Array.isArray(settings.timetable) ? settings.timetable : []).slice(0, 50);
  const studentIdSet = new Set(studentIds.map(String));
  const progressNotes = (Array.isArray(settings.progressNotes) ? settings.progressNotes : [])
    .filter((n) => n.visibility !== 'staff' && studentIdSet.has(String(n.studentId)))
    .slice(0, 30)
    .map((n) => ({
      id: n.id,
      studentId: n.studentId,
      studentName: n.studentName,
      body: n.body,
      createdAt: n.createdAt,
      createdBy: n.createdBy,
    }));
  const transportRoutes = (Array.isArray(settings.transportRoutes) ? settings.transportRoutes : []).slice(0, 20);

  res.json({
    tenant: tenant ? { id: tenant.id, name: tenant.name } : null,
    workspaceName: tenant?.name || null,
    feeCollection: {
      upiId,
      payeeName,
      unpaidTotal,
      familyUpiUrl,
    },
    announcements,
    onlineClasses,
    homework,
    timetable,
    progressNotes,
    transportRoutes,
    students: toApiList(students),
    payments: toApiList(payments),
    attendance: toApiList(attendance),
  });
});

module.exports = {
  requestAccess,
  verifyAccess,
  parentDashboard,
};
