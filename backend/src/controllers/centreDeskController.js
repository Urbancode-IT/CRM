const { prisma, masterPrisma } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const {
  newId,
  readTenantSettings,
  writeTenantSettings,
  prependToSettingsList,
  asArray,
} = require('../utils/tenantSettingsList');

const listAnnouncements = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  if (!data) {
    res.status(404);
    throw new Error('Workspace not found');
  }
  const list = asArray(data.settings.announcements).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  res.json({ announcements: list });
});

const createAnnouncement = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  const body = String(req.body.body || '').trim();
  if (!title) {
    res.status(400);
    throw new Error('Title is required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.announcements);
  const item = {
    id: newId(),
    title,
    body,
    active: req.body.active !== false,
    createdAt: new Date().toISOString(),
    createdBy: req.user?.name || '',
  };
  list.unshift(item);
  data.settings.announcements = list.slice(0, 100);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const updateAnnouncement = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.announcements);
  const idx = list.findIndex((a) => a.id === req.params.id);
  if (idx < 0) {
    res.status(404);
    throw new Error('Announcement not found');
  }
  const prev = list[idx];
  list[idx] = {
    ...prev,
    title: req.body.title !== undefined ? String(req.body.title).trim() : prev.title,
    body: req.body.body !== undefined ? String(req.body.body).trim() : prev.body,
    active: req.body.active !== undefined ? Boolean(req.body.active) : prev.active,
    updatedAt: new Date().toISOString(),
  };
  data.settings.announcements = list;
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json(list[idx]);
});

const deleteAnnouncement = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.announcements = asArray(data.settings.announcements).filter((a) => a.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listTrials = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.trialBookings).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  const clientBase = String(process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  res.json({
    trials: list,
    publicUrl: `${clientBase}/trial/${data.tenant.slug}`,
    slug: data.tenant.slug,
  });
});

const updateTrial = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.trialBookings);
  const idx = list.findIndex((t) => t.id === req.params.id);
  if (idx < 0) {
    res.status(404);
    throw new Error('Trial booking not found');
  }
  const prev = list[idx];
  list[idx] = {
    ...prev,
    status: req.body.status || prev.status,
    note: req.body.note !== undefined ? String(req.body.note) : prev.note,
    preferredDate: req.body.preferredDate !== undefined ? req.body.preferredDate : prev.preferredDate,
    updatedAt: new Date().toISOString(),
  };
  data.settings.trialBookings = list;
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json(list[idx]);
});

const convertTrialToStudent = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.trialBookings);
  const idx = list.findIndex((t) => t.id === req.params.id);
  if (idx < 0) {
    res.status(404);
    throw new Error('Trial booking not found');
  }
  const trial = list[idx];
  const student = await prisma.student.create({
    data: {
      tenantId: req.tenantId,
      name: trial.name || 'Trial student',
      phone: trial.phone || '',
      parentName: trial.parentName || trial.name || '',
      parentPhone: trial.phone || '',
      parentEmail: trial.email || '',
      notes: `Converted from trial booking ${trial.id}. ${trial.note || ''}`.trim(),
      status: 'active',
      monthlyFee: Number(req.body.monthlyFee) || 0,
      grade: trial.grade || '',
      batch: trial.batch || '',
    },
  });
  list[idx] = {
    ...trial,
    status: 'converted',
    convertedStudentId: student.id,
    updatedAt: new Date().toISOString(),
  };
  data.settings.trialBookings = list;
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ trial: list[idx], student });
});

const listOnlineClasses = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  res.json({ classes: asArray(data.settings.onlineClasses) });
});

const saveOnlineClass = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.onlineClasses);
  const title = String(req.body.title || '').trim();
  const link = String(req.body.link || '').trim();
  if (!title || !link) {
    res.status(400);
    throw new Error('Title and meeting link are required');
  }
  let item;
  if (req.body.id) {
    const idx = list.findIndex((c) => c.id === req.body.id);
    if (idx < 0) {
      res.status(404);
      throw new Error('Class link not found');
    }
    item = {
      ...list[idx],
      title,
      link,
      batch: String(req.body.batch || '').trim(),
      schedule: String(req.body.schedule || '').trim(),
      updatedAt: new Date().toISOString(),
    };
    list[idx] = item;
  } else {
    item = {
      id: newId(),
      title,
      link,
      batch: String(req.body.batch || '').trim(),
      schedule: String(req.body.schedule || '').trim(),
      createdAt: new Date().toISOString(),
    };
    list.unshift(item);
  }
  data.settings.onlineClasses = list.slice(0, 50);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(req.body.id ? 200 : 201).json(item);
});

const deleteOnlineClass = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.onlineClasses = asArray(data.settings.onlineClasses).filter((c) => c.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listReferrals = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  res.json({ referrals: asArray(data.settings.referrals) });
});

const createReferral = asyncHandler(async (req, res) => {
  const referrerName = String(req.body.referrerName || '').trim();
  const referredName = String(req.body.referredName || '').trim();
  if (!referrerName || !referredName) {
    res.status(400);
    throw new Error('Referrer and referred names are required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.referrals);
  const item = {
    id: newId(),
    referrerName,
    referredName,
    phone: String(req.body.phone || '').trim(),
    reward: String(req.body.reward || '').trim(),
    status: req.body.status || 'pending',
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  data.settings.referrals = list.slice(0, 200);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const updateReferral = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.referrals);
  const idx = list.findIndex((r) => r.id === req.params.id);
  if (idx < 0) {
    res.status(404);
    throw new Error('Referral not found');
  }
  list[idx] = {
    ...list[idx],
    status: req.body.status || list[idx].status,
    reward: req.body.reward !== undefined ? String(req.body.reward) : list[idx].reward,
    updatedAt: new Date().toISOString(),
  };
  data.settings.referrals = list;
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json(list[idx]);
});

const listBranches = asyncHandler(async (req, res) => {
  const { branchesFromTenant } = require('../utils/branchScope');
  const data = await readTenantSettings(prisma, req.tenantId);
  res.json({ branches: branchesFromTenant(data.tenant) });
});

const listPayroll = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const year = req.query.year ? Number(req.query.year) : null;
  const month = req.query.month ? Number(req.query.month) : null;
  let list = asArray(data.settings.payrollRuns);
  if (year) list = list.filter((p) => Number(p.year) === year);
  if (month) list = list.filter((p) => Number(p.month) === month);
  list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  res.json({ runs: list });
});

const generatePayroll = asyncHandler(async (req, res) => {
  const now = new Date();
  const month = Number(req.body.month) || now.getMonth() + 1;
  const year = Number(req.body.year) || now.getFullYear();
  const branchId = req.body.branchId ? String(req.body.branchId) : '';

  const data = await readTenantSettings(prisma, req.tenantId);
  const { filterByBranchId } = require('../utils/branchScope');
  let instructors = await prisma.instructor.findMany({
    where: { tenantId: req.tenantId, status: 'active' },
  });
  if (branchId) instructors = filterByBranchId(instructors, branchId);

  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59, 999);
  const attendance = await prisma.instructorAttendance.findMany({
    where: {
      tenantId: req.tenantId,
      date: { gte: start, lte: end },
      instructorId: { in: instructors.map((i) => i.id) },
      status: { in: ['present', 'late'] },
    },
    select: { instructorId: true },
  });
  const daysMap = new Map();
  for (const row of attendance) {
    daysMap.set(row.instructorId, (daysMap.get(row.instructorId) || 0) + 1);
  }

  const existing = asArray(data.settings.payrollRuns);
  const created = [];
  for (const inst of instructors) {
    const already = existing.find(
      (p) =>
        p.instructorId === inst.id && Number(p.month) === month && Number(p.year) === year
    );
    if (already) continue;
    const daysPresent = daysMap.get(inst.id) || 0;
    const gross = Number(inst.monthlyPay) || 0;
    const deductions = Number(req.body.defaultDeduction) || 0;
    const net = Math.max(0, gross - deductions);
    const item = {
      id: newId(),
      instructorId: inst.id,
      staffName: inst.name,
      month,
      year,
      daysPresent,
      gross,
      deductions,
      net,
      status: 'draft',
      branchId: (inst.customValues && inst.customValues.branchId) || '',
      createdAt: new Date().toISOString(),
    };
    created.push(item);
    existing.unshift(item);
  }
  data.settings.payrollRuns = existing.slice(0, 500);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json({ created: created.length, runs: created });
});

const updatePayroll = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.payrollRuns);
  const idx = list.findIndex((p) => p.id === req.params.id);
  if (idx < 0) {
    res.status(404);
    throw new Error('Payroll run not found');
  }
  const prev = list[idx];
  const deductions = req.body.deductions !== undefined ? Number(req.body.deductions) || 0 : prev.deductions;
  const gross = req.body.gross !== undefined ? Number(req.body.gross) || 0 : prev.gross;
  list[idx] = {
    ...prev,
    deductions,
    gross,
    net: Math.max(0, gross - deductions),
    daysPresent:
      req.body.daysPresent !== undefined ? Number(req.body.daysPresent) || 0 : prev.daysPresent,
    status: req.body.status || prev.status,
    paidDate:
      req.body.status === 'paid'
        ? req.body.paidDate || new Date().toISOString()
        : req.body.paidDate !== undefined
          ? req.body.paidDate
          : prev.paidDate,
    updatedAt: new Date().toISOString(),
  };
  data.settings.payrollRuns = list;
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json(list[idx]);
});

const payrollSlip = asyncHandler(async (req, res) => {
  const { buildPayrollSlipPdf } = require('../utils/payrollSlipPdf');
  const data = await readTenantSettings(prisma, req.tenantId);
  const run = asArray(data.settings.payrollRuns).find((p) => p.id === req.params.id);
  if (!run) {
    res.status(404);
    throw new Error('Payroll run not found');
  }
  const pdf = await buildPayrollSlipPdf({
    workspace: data.tenant.name,
    staffName: run.staffName,
    month: run.month,
    year: run.year,
    daysPresent: run.daysPresent,
    gross: run.gross,
    deductions: run.deductions,
    net: run.net,
    status: run.status,
    paidDate: run.paidDate,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="salary-${run.staffName || 'staff'}-${run.year}-${run.month}.pdf"`
  );
  res.send(pdf);
});

const syncWhatsAppTemplates = asyncHandler(async (req, res) => {
  const { fetchWhatsAppMessageTemplates } = require('../services/messagingService');
  const { mergeChannelTemplates } = require('../constants/systemExtras');
  const data = await readTenantSettings(prisma, req.tenantId);
  const result = await fetchWhatsAppMessageTemplates(data.settings);
  data.settings.whatsappMetaTemplates = {
    syncedAt: new Date().toISOString(),
    ok: result.ok,
    reason: result.reason || null,
    templates: result.templates || [],
  };

  // Auto-map Meta template names onto channel catalog when names match codes loosely
  const channelTemplates = { ...(data.settings.channelTemplates || {}) };
  for (const t of result.templates || []) {
    if (String(t.status).toUpperCase() !== 'APPROVED') continue;
    const keyGuess = [
      'wa_fee_reminder',
      'wa_absent',
      'wa_announcement',
    ].find((code) => t.name.toLowerCase().includes(code.replace('wa_', '').replace(/_/g, '')) || t.name.toLowerCase().includes(code));
    // Prefer exact/near name match against our codes
    const code =
      ['wa_fee_reminder', 'wa_absent', 'wa_announcement'].find(
        (c) => c === t.name || t.name.replace(/-/g, '_') === c
      ) || null;
    if (code) {
      channelTemplates[code] = {
        ...(channelTemplates[code] || {}),
        metaName: t.name,
        metaLanguage: t.language || 'en',
        metaStatus: t.status,
        lastSyncedAt: new Date().toISOString(),
      };
    } else if (keyGuess) {
      channelTemplates[keyGuess] = {
        ...(channelTemplates[keyGuess] || {}),
        metaName: channelTemplates[keyGuess]?.metaName || t.name,
        metaLanguage: channelTemplates[keyGuess]?.metaLanguage || t.language || 'en',
        metaStatus: t.status,
        lastSyncedAt: new Date().toISOString(),
      };
    }
  }
  data.settings.channelTemplates = channelTemplates;
  await writeTenantSettings(prisma, req.tenantId, data.settings);

  res.json({
    ok: result.ok,
    reason: result.reason,
    count: (result.templates || []).length,
    syncedAt: data.settings.whatsappMetaTemplates.syncedAt,
    channelTemplates: mergeChannelTemplates(channelTemplates),
    templates: result.templates || [],
  });
});

const listWhatsAppSync = asyncHandler(async (req, res) => {
  const { mergeChannelTemplates } = require('../constants/systemExtras');
  const data = await readTenantSettings(prisma, req.tenantId);
  res.json({
    sync: data.settings.whatsappMetaTemplates || { templates: [], syncedAt: null },
    channelTemplates: mergeChannelTemplates(data.settings.channelTemplates || {}),
  });
});

const mapWhatsAppTemplate = asyncHandler(async (req, res) => {
  const code = String(req.params.code || '');
  const metaName = String(req.body.metaName || '').trim();
  const metaLanguage = String(req.body.metaLanguage || 'en').trim();
  const data = await readTenantSettings(prisma, req.tenantId);
  const channelTemplates = { ...(data.settings.channelTemplates || {}) };
  channelTemplates[code] = {
    ...(channelTemplates[code] || {}),
    metaName,
    metaLanguage,
    lastSyncedAt: new Date().toISOString(),
  };
  data.settings.channelTemplates = channelTemplates;
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json(channelTemplates[code]);
});

/** Public trial booking by tenant slug */
const publicTrialMeta = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase();
  const tenant = await masterPrisma.tenant.findFirst({
    where: { slug, status: { not: 'suspended' } },
    select: { id: true, name: true, slug: true },
  });
  if (!tenant) {
    res.status(404);
    throw new Error('Centre not found');
  }
  res.json({ name: tenant.name, slug: tenant.slug });
});

const publicCreateTrial = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase();
  const tenant = await masterPrisma.tenant.findFirst({
    where: { slug, status: { not: 'suspended' } },
    select: { id: true, name: true, settings: true },
  });
  if (!tenant) {
    res.status(404);
    throw new Error('Centre not found');
  }
  const name = String(req.body.name || '').trim();
  const phone = String(req.body.phone || '').trim();
  if (!name || !phone) {
    res.status(400);
    throw new Error('Name and phone are required');
  }
  const item = {
    id: newId(),
    name,
    phone,
    email: String(req.body.email || '').trim(),
    parentName: String(req.body.parentName || '').trim(),
    grade: String(req.body.grade || '').trim(),
    batch: String(req.body.batch || '').trim(),
    preferredDate: String(req.body.preferredDate || '').trim(),
    note: String(req.body.note || '').trim(),
    status: 'new',
    createdAt: new Date().toISOString(),
  };
  await prependToSettingsList(tenant.id, 'trialBookings', item, 300);
  res.status(201).json({ ok: true, message: `Trial request sent to ${tenant.name}` });
});

function dobFromEntity(entity) {
  const cv = entity?.customValues && typeof entity.customValues === 'object' ? entity.customValues : {};
  return String(cv.dateOfBirth || cv.dob || cv.birthday || '').slice(0, 10);
}

function isBirthdayToday(isoDate, now = new Date()) {
  if (!isoDate || isoDate.length < 10) return false;
  const [, m, d] = isoDate.split('-').map(Number);
  return m === now.getMonth() + 1 && d === now.getDate();
}

/** `settings.notifications` holds the on/off switches; older rows kept this list there. */
function notificationFeed(settings) {
  return asArray(settings.notificationFeed || settings.notifications);
}

const getNotifications = asyncHandler(async (req, res) => {
  const { studentWhere } = require('../utils/studentQuery');
  const data = await readTenantSettings(prisma, req.tenantId);
  const now = new Date();
  const items = [];

  const newTrials = asArray(data.settings.trialBookings).filter((t) => t.status === 'new' || !t.status);
  if (newTrials.length) {
    items.push({
      id: 'trials',
      type: 'trial',
      title: `${newTrials.length} new trial request(s)`,
      href: '/app/centre-desk',
      createdAt: newTrials[0]?.createdAt || now.toISOString(),
    });
  }

  const pendingLeave = asArray(data.settings.staffLeaves).filter((l) => l.status === 'pending');
  if (pendingLeave.length) {
    items.push({
      id: 'leaves',
      type: 'leave',
      title: `${pendingLeave.length} leave request(s) pending`,
      href: '/app/centre-desk',
      createdAt: pendingLeave[0]?.createdAt || now.toISOString(),
    });
  }

  const overdueCount = await prisma.payment.count({
    where: { tenantId: req.tenantId, status: 'overdue' },
  });
  if (overdueCount > 0) {
    items.push({
      id: 'overdue',
      type: 'fee',
      title: `${overdueCount} overdue fee(s)`,
      href: '/app/payments?status=overdue',
      createdAt: now.toISOString(),
    });
  }

  const students = await prisma.student.findMany({
    where: studentWhere({ tenantId: req.tenantId, status: 'active' }),
    select: { id: true, name: true, customValues: true },
    take: 500,
  });
  const bdayStudents = students.filter((s) => isBirthdayToday(dobFromEntity(s), now));
  for (const s of bdayStudents.slice(0, 5)) {
    items.push({
      id: `bday-${s.id}`,
      type: 'birthday',
      title: `Birthday today: ${s.name}`,
      href: `/app/students/${s.id}`,
      createdAt: now.toISOString(),
    });
  }

  const unread = notificationFeed(data.settings).filter((n) => !n.read);
  for (const n of unread.slice(0, 10)) {
    items.push({
      id: n.id,
      type: n.type || 'note',
      title: n.title,
      href: n.href || '/app',
      createdAt: n.createdAt,
    });
  }

  const lowStock = asArray(data.settings.inventory).filter(
    (i) => Number(i.reorderAt) > 0 && Number(i.qty) <= Number(i.reorderAt)
  );
  if (lowStock.length) {
    items.push({
      id: 'inventory-low',
      type: 'inventory',
      title: `${lowStock.length} inventory item(s) need reorder`,
      href: '/app/ops',
      createdAt: now.toISOString(),
    });
  }

  const openLost = asArray(data.settings.lostFound).filter((i) => i.status === 'open');
  if (openLost.length) {
    items.push({
      id: 'lost-open',
      type: 'lost',
      title: `${openLost.length} open lost & found item(s)`,
      href: '/app/ops',
      createdAt: openLost[0]?.createdAt || now.toISOString(),
    });
  }

  items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  res.json({ items: items.slice(0, 20), count: items.length });
});

const createNotification = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  if (!title) {
    res.status(400);
    throw new Error('Title required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = notificationFeed(data.settings);
  const item = {
    id: newId(),
    title,
    type: String(req.body.type || 'note'),
    href: String(req.body.href || '/app'),
    read: false,
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  data.settings.notificationFeed = list.slice(0, 100);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const markNotificationsRead = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : null;
  data.settings.notificationFeed = notificationFeed(data.settings).map((n) => {
    if (!ids || ids.includes(n.id)) return { ...n, read: true };
    return n;
  });
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listStaffLeaves = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.staffLeaves).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  res.json({ leaves: list });
});

const createStaffLeave = asyncHandler(async (req, res) => {
  const instructorId = String(req.body.instructorId || '').trim();
  const fromDate = String(req.body.fromDate || '').slice(0, 10);
  const toDate = String(req.body.toDate || '').slice(0, 10);
  if (!instructorId || !fromDate || !toDate) {
    res.status(400);
    throw new Error('instructorId, fromDate and toDate are required');
  }
  const instructor = await prisma.instructor.findFirst({
    where: { id: instructorId, tenantId: req.tenantId },
    select: { id: true, name: true },
  });
  if (!instructor) {
    res.status(404);
    throw new Error('Instructor not found');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.staffLeaves);
  const item = {
    id: newId(),
    instructorId: instructor.id,
    staffName: instructor.name,
    fromDate,
    toDate,
    reason: String(req.body.reason || '').trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  data.settings.staffLeaves = list.slice(0, 200);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const updateStaffLeave = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.staffLeaves);
  const idx = list.findIndex((l) => l.id === req.params.id);
  if (idx < 0) {
    res.status(404);
    throw new Error('Leave not found');
  }
  list[idx] = {
    ...list[idx],
    status: req.body.status || list[idx].status,
    note: req.body.note !== undefined ? String(req.body.note) : list[idx].note,
    updatedAt: new Date().toISOString(),
  };
  data.settings.staffLeaves = list;
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json(list[idx]);
});

const listTimetable = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  res.json({ slots: asArray(data.settings.timetable) });
});

const saveTimetableSlot = asyncHandler(async (req, res) => {
  const day = String(req.body.day || '').trim(); // Mon..Sun
  const startTime = String(req.body.startTime || '').trim();
  const endTime = String(req.body.endTime || '').trim();
  const title = String(req.body.title || '').trim();
  if (!day || !startTime || !title) {
    res.status(400);
    throw new Error('day, startTime and title are required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.timetable);
  let item;
  if (req.body.id) {
    const idx = list.findIndex((s) => s.id === req.body.id);
    if (idx < 0) {
      res.status(404);
      throw new Error('Slot not found');
    }
    item = {
      ...list[idx],
      day,
      startTime,
      endTime,
      title,
      batch: String(req.body.batch || '').trim(),
      instructorName: String(req.body.instructorName || '').trim(),
      room: String(req.body.room || '').trim(),
      updatedAt: new Date().toISOString(),
    };
    list[idx] = item;
  } else {
    item = {
      id: newId(),
      day,
      startTime,
      endTime,
      title,
      batch: String(req.body.batch || '').trim(),
      instructorName: String(req.body.instructorName || '').trim(),
      room: String(req.body.room || '').trim(),
      createdAt: new Date().toISOString(),
    };
    list.push(item);
  }
  data.settings.timetable = list.slice(0, 200);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(req.body.id ? 200 : 201).json(item);
});

const deleteTimetableSlot = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.timetable = asArray(data.settings.timetable).filter((s) => s.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listExpenses = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  let list = asArray(data.settings.expenses);
  const month = req.query.month ? Number(req.query.month) : null;
  const year = req.query.year ? Number(req.query.year) : null;
  if (month || year) {
    list = list.filter((e) => {
      const d = String(e.date || '');
      if (year && !d.startsWith(String(year))) return false;
      if (month) {
        const m = Number(d.slice(5, 7));
        if (m !== month) return false;
      }
      return true;
    });
  }
  list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const total = list.reduce((s, e) => s + Number(e.amount || 0), 0);
  res.json({ expenses: list, total });
});

const createExpense = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  const amount = Number(req.body.amount);
  if (!title || !(amount > 0)) {
    res.status(400);
    throw new Error('Title and positive amount required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.expenses);
  const item = {
    id: newId(),
    title,
    amount,
    category: String(req.body.category || 'General').trim(),
    date: String(req.body.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
    note: String(req.body.note || '').trim(),
    branchId: String(req.body.branchId || '').trim(),
    createdAt: new Date().toISOString(),
    createdBy: req.user?.name || '',
  };
  list.unshift(item);
  data.settings.expenses = list.slice(0, 500);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const deleteExpense = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.expenses = asArray(data.settings.expenses).filter((e) => e.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

const listHomework = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.homework).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  res.json({ homework: list });
});

const createHomework = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  if (!title) {
    res.status(400);
    throw new Error('Title required');
  }
  const data = await readTenantSettings(prisma, req.tenantId);
  const list = asArray(data.settings.homework);
  const item = {
    id: newId(),
    title,
    body: String(req.body.body || '').trim(),
    batch: String(req.body.batch || '').trim(),
    dueDate: String(req.body.dueDate || '').slice(0, 10),
    active: req.body.active !== false,
    createdAt: new Date().toISOString(),
    createdBy: req.user?.name || '',
  };
  list.unshift(item);
  data.settings.homework = list.slice(0, 200);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.status(201).json(item);
});

const deleteHomework = asyncHandler(async (req, res) => {
  const data = await readTenantSettings(prisma, req.tenantId);
  data.settings.homework = asArray(data.settings.homework).filter((h) => h.id !== req.params.id);
  await writeTenantSettings(prisma, req.tenantId, data.settings);
  res.json({ ok: true });
});

module.exports = {
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  listTrials,
  updateTrial,
  convertTrialToStudent,
  listOnlineClasses,
  saveOnlineClass,
  deleteOnlineClass,
  listReferrals,
  createReferral,
  updateReferral,
  listBranches,
  listPayroll,
  generatePayroll,
  updatePayroll,
  payrollSlip,
  syncWhatsAppTemplates,
  listWhatsAppSync,
  mapWhatsAppTemplate,
  publicTrialMeta,
  publicCreateTrial,
  getNotifications,
  createNotification,
  markNotificationsRead,
  listStaffLeaves,
  createStaffLeave,
  updateStaffLeave,
  listTimetable,
  saveTimetableSlot,
  deleteTimetableSlot,
  listExpenses,
  createExpense,
  deleteExpense,
  listHomework,
  createHomework,
  deleteHomework,
};
