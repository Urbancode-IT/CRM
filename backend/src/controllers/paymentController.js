const { prisma, masterPrisma } = require('../config/db');
const { toApi, toApiList } = require('../utils/toApi');
const { studentWhere, notificationEmail } = require('../utils/studentQuery');
const asyncHandler = require('../utils/asyncHandler');
const emailService = require('../services/emailService');
const messagingService = require('../services/messagingService');
const { readTenantSettings, writeTenantSettings } = require('../utils/tenantSettingsList');
const { escapeHtml } = require('../utils/escapeHtml');
const { notificationOn } = require('../services/tenantPrefs');
const pick = require('../utils/pick');
const { buildReceiptPdf } = require('../utils/receiptPdf');
const { familyKeyFromStudent, familyLabelFromStudent } = require('../utils/familyKey');
const { buildUpiPayUrl, feeCollectionFromTenant, sanitizeVpa } = require('../utils/upiLink');

const UNPAID = ['pending', 'partial', 'overdue'];

const PAYMENT_FIELDS = ['student', 'amount', 'month', 'year', 'dueDate', 'paidDate', 'status', 'method', 'notes'];

/** Map API payload (student, date strings, numeric strings) to Prisma payment data. */
function normalizePaymentData(data) {
  const { student, ...rest } = data;
  const out = { ...rest };
  if (student !== undefined) out.studentId = student ? String(student) : student;
  if (out.amount !== undefined) out.amount = Number(out.amount);
  if (out.month !== undefined) out.month = Number(out.month);
  if (out.year !== undefined) out.year = Number(out.year);
  if (out.dueDate !== undefined) out.dueDate = out.dueDate ? new Date(out.dueDate) : undefined;
  if (out.paidDate !== undefined) out.paidDate = out.paidDate ? new Date(out.paidDate) : null;
  return out;
}

/** Keep paidAmount and paidDate in step when the status is set directly. */
function paidFields(data, existing = {}) {
  const status = data.status ?? existing.status;
  if (status === 'paid') {
    return {
      paidAmount: data.amount ?? existing.amount,
      paidDate: data.paidDate || existing.paidDate || new Date(),
    };
  }
  return existing.status === 'paid' ? { paidAmount: 0, paidDate: null } : {};
}

/** What is still to be paid; `amount` is the full fee. */
function outstandingOf(payment) {
  return Math.max(0, Number(payment.amount || 0) - Number(payment.paidAmount || 0));
}

/** Email the receipt unless the business switched receipts off. Returns whether it was sent. */
async function emailReceipt(req, payment, student) {
  if (!notificationOn(req.tenant?.settings, 'feeReceiptEmail')) return false;
  const result = await emailService.sendReceiptEmail(notificationEmail(student), {
    tenantId: req.tenantId,
    studentName: student?.name,
    amount: payment.amount,
    month: payment.month,
    year: payment.year,
    paidDate: payment.paidDate,
    method: payment.method,
  });
  return Boolean(result?.sent);
}

async function assertStudentInTenant(req, res, studentId) {
  const student = studentId
    ? await prisma.student.findFirst({
        where: studentWhere({ id: String(studentId), tenantId: req.tenantId }),
        select: { id: true },
      })
    : null;
  if (!student) {
    res.status(400);
    throw new Error('Student not found in this workspace');
  }
  return student;
}

const getPayments = asyncHandler(async (req, res) => {
  const { student, status, month, year } = req.query;
  const where = { tenantId: req.tenantId };
  if (student) where.studentId = String(student);
  if (status) where.status = status;
  if (month) where.month = Number(month);
  if (year) where.year = Number(year);

  const payments = await prisma.payment.findMany({
    where,
    include: {
      student: {
        select: {
          id: true,
          name: true,
          email: true,
          parentEmail: true,
          parentPhone: true,
          parentName: true,
          phone: true,
        },
      },
    },
    orderBy: [{ year: 'desc' }, { month: 'desc' }],
  });
  res.json(toApiList(payments));
});

async function loadTenantFeeSettings(tenantId) {
  const tenant = await masterPrisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, name: true, settings: true },
  });
  return { tenant, fee: feeCollectionFromTenant(tenant) };
}

const getFeeCollectionSettings = asyncHandler(async (req, res) => {
  const { fee } = await loadTenantFeeSettings(req.tenantId);
  res.json({
    upiId: fee.upiId,
    payeeName: fee.payeeName,
    gstin: fee.gstin || '',
    gstRate: fee.gstRate || 0,
    managedByPlatform: true,
  });
});

const updateFeeCollectionSettings = asyncHandler(async (req, res) => {
  const current = await readTenantSettings(masterPrisma, req.tenantId);
  if (!current) {
    res.status(404);
    throw new Error('Workspace not found');
  }
  const { tenant, settings } = current;
  const saved = feeCollectionFromTenant({ ...tenant, settings });
  const { upiId, payeeName } = req.body;
  const changesAccount =
    (upiId !== undefined && sanitizeVpa(upiId) !== saved.upiId) ||
    (payeeName !== undefined && String(payeeName || tenant.name || 'Centre').trim().slice(0, 50) !== saved.payeeName);
  if (changesAccount) {
    res.status(403);
    throw new Error('The UPI account is set up by the platform. Contact support to change it.');
  }

  const gstin = req.body.gstin !== undefined ? String(req.body.gstin || '').trim().slice(0, 20) : saved.gstin;
  const gstRate = req.body.gstRate !== undefined ? Number(req.body.gstRate) || 0 : saved.gstRate;
  settings.feeCollection = { ...(settings.feeCollection || {}), gstin, gstRate };
  await writeTenantSettings(masterPrisma, tenant.id, settings);
  res.json({ upiId: saved.upiId, payeeName: saved.payeeName, gstin, gstRate, managedByPlatform: true });
});

function monthLabel(month, year) {
  return new Date(year, month - 1, 1).toLocaleString('default', { month: 'short', year: 'numeric' });
}

async function buildPayLinkForPayment(payment, tenant) {
  const fee = feeCollectionFromTenant(tenant);
  const note = `Fee ${monthLabel(payment.month, payment.year)} · ${payment.student?.name || ''}`.trim();
  const upiUrl = fee.upiId
    ? buildUpiPayUrl({
        vpa: fee.upiId,
        payeeName: fee.payeeName,
        amount: outstandingOf(payment),
        note,
        transactionRef: String(payment.id).slice(-20),
      })
    : '';
  return {
    upiId: fee.upiId,
    payeeName: fee.payeeName,
    upiUrl,
    amount: outstandingOf(payment),
    note,
  };
}

const sendPayLink = asyncHandler(async (req, res) => {
  const payment = await prisma.payment.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId, status: { in: UNPAID } },
    include: { student: true },
  });
  if (!payment) {
    res.status(404);
    throw new Error('Unpaid fee record not found');
  }

  const { tenant, fee } = await loadTenantFeeSettings(req.tenantId);
  if (!fee.upiId) {
    res.status(400);
    throw new Error('Set your centre UPI ID in Payments settings first');
  }

  const link = await buildPayLinkForPayment(payment, tenant);
  const phone = payment.student?.parentPhone || payment.student?.phone;
  const email = notificationEmail(payment.student);
  if (!phone && !email) {
    res.status(400);
    throw new Error('Student has no parent phone or email');
  }

  const subject = `Fee due · ${payment.student?.name || 'Student'}`;
  const message = [
    `Fee of ₹${outstandingOf(payment).toLocaleString('en-IN')} for ${monthLabel(payment.month, payment.year)} is due.`,
    fee.upiId ? `Pay via UPI: ${fee.upiId}` : '',
    link.upiUrl ? `Open UPI: ${link.upiUrl}` : '',
    `After paying, reply with the UTR — ${fee.payeeName}.`,
  ]
    .filter(Boolean)
    .join('\n');

  const results = await messagingService.notifyParent({
    tenantId: req.tenantId,
    phone,
    email,
    subject,
    message,
    prefer: phone ? 'whatsapp' : 'sms',
  });

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      lastReminderSentAt: new Date(),
      reminderCount: (payment.reminderCount || 0) + 1,
    },
  });

  res.json({
    ok: true,
    upiId: fee.upiId,
    upiUrl: link.upiUrl,
    channels: results,
  });
});

const getFamilyDues = asyncHandler(async (req, res) => {
  const payments = await prisma.payment.findMany({
    where: { tenantId: req.tenantId, status: { in: UNPAID } },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          parentName: true,
          parentEmail: true,
          parentPhone: true,
          phone: true,
          email: true,
        },
      },
    },
    orderBy: [{ year: 'asc' }, { month: 'asc' }],
  });

  const groups = new Map();
  for (const payment of payments) {
    const key = familyKeyFromStudent(payment.student);
    if (!groups.has(key)) {
      groups.set(key, {
        familyKey: key,
        label: familyLabelFromStudent(payment.student),
        parentPhone: payment.student?.parentPhone || '',
        parentEmail: payment.student?.parentEmail || '',
        students: [],
        studentIds: new Set(),
        paymentIds: [],
        totalDue: 0,
        overdueCount: 0,
      });
    }
    const g = groups.get(key);
    if (payment.student?.id && !g.studentIds.has(payment.student.id)) {
      g.studentIds.add(payment.student.id);
      g.students.push({ id: payment.student.id, name: payment.student.name });
    }
    g.paymentIds.push(payment.id);
    g.totalDue += outstandingOf(payment);
    if (payment.status === 'overdue') g.overdueCount += 1;
  }

  const families = [...groups.values()]
    .map((g) => ({
      familyKey: g.familyKey,
      label: g.label,
      parentPhone: g.parentPhone,
      parentEmail: g.parentEmail,
      students: g.students,
      paymentIds: g.paymentIds,
      paymentCount: g.paymentIds.length,
      totalDue: g.totalDue,
      overdueCount: g.overdueCount,
    }))
    .sort((a, b) => b.totalDue - a.totalDue);

  res.json({ families, count: families.length });
});

const createPayment = asyncHandler(async (req, res) => {
  const data = normalizePaymentData(pick(req.body, PAYMENT_FIELDS));
  await assertStudentInTenant(req, res, data.studentId);
  try {
    const payment = await prisma.payment.create({
      data: { ...data, ...paidFields(data), tenantId: req.tenantId },
    });
    res.status(201).json(toApi(payment));
  } catch (err) {
    if (err.code === 'P2002') {
      res.status(409);
      throw new Error('A payment already exists for this student, month and year');
    }
    throw err;
  }
});

const markPaid = asyncHandler(async (req, res) => {
  const payment = await prisma.payment.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
    include: { student: true },
  });
  if (!payment) {
    res.status(404);
    throw new Error('Payment not found');
  }

  const paid = await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: 'paid',
      paidAmount: payment.amount,
      paidDate: req.body.paidDate ? new Date(req.body.paidDate) : new Date(),
      method: req.body.method || payment.method,
    },
  });

  const receiptSent = await emailReceipt(req, paid, payment.student);

  const final = await prisma.payment.update({
    where: { id: payment.id },
    data: { receiptSent },
    include: { student: true },
  });

  res.json(toApi(final));
});

const updatePayment = asyncHandler(async (req, res) => {
  const data = normalizePaymentData(pick(req.body, PAYMENT_FIELDS));
  const existing = await prisma.payment.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
    select: { id: true, amount: true, status: true, paidDate: true },
  });
  if (!existing) {
    res.status(404);
    throw new Error('Payment not found');
  }
  Object.assign(data, paidFields(data, existing));
  if (data.studentId !== undefined) await assertStudentInTenant(req, res, data.studentId);
  try {
    const payment = await prisma.payment.update({ where: { id: existing.id }, data });
    res.json(toApi(payment));
  } catch (err) {
    if (err.code === 'P2002') {
      res.status(409);
      throw new Error('A payment already exists for this student, month and year');
    }
    throw err;
  }
});

const deletePayment = asyncHandler(async (req, res) => {
  const payment = await prisma.payment.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
    select: { id: true },
  });
  if (!payment) {
    res.status(404);
    throw new Error('Payment not found');
  }
  await prisma.payment.delete({ where: { id: payment.id } });
  res.json({ message: 'Payment deleted' });
});

const getReceipt = asyncHandler(async (req, res) => {
  const payment = await prisma.payment.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
    include: { student: true },
  });
  if (!payment) {
    res.status(404);
    throw new Error('Payment not found');
  }
  if (payment.status !== 'paid') {
    res.status(400);
    throw new Error('Receipt available only for paid invoices');
  }

  const monthName = new Date(payment.year, payment.month - 1, 1).toLocaleString('default', {
    month: 'long',
  });
  const workspace = req.tenant?.name || 'Tusion';
  const receiptPayload = {
    workspace,
    studentName: payment.student?.name || '',
    amount: payment.amount,
    month: payment.month,
    year: payment.year,
    paidDate: payment.paidDate,
    method: payment.method,
    receiptId: payment.id,
  };

  if (req.query.format === 'json') {
    return res.json({ receipt: { id: payment.id, ...receiptPayload } });
  }

  if (req.query.format === 'html') {
    const html = `<!doctype html>
<html><head><meta charset="utf-8"/><title>Receipt ${payment.id}</title>
<style>
  body{font-family:Manrope,Segoe UI,sans-serif;color:#0f172a;padding:32px;max-width:720px;margin:auto}
  h1{font-size:22px;margin:0 0 4px} .muted{color:#64748b;font-size:13px}
  table{width:100%;border-collapse:collapse;margin-top:24px}
  td,th{border-bottom:1px solid #e2e8f0;padding:10px 0;text-align:left;font-size:14px}
  .amount{font-size:28px;font-weight:700;margin-top:16px}
  @media print{button{display:none}}
</style></head><body>
  <button onclick="window.print()">Print / Save PDF</button>
  <h1>${escapeHtml(workspace)}</h1>
  <p class="muted">Fee receipt</p>
  <p class="amount">₹${Number(payment.amount).toLocaleString('en-IN')}</p>
  <table>
    <tr><th>Student</th><td>${escapeHtml(payment.student?.name)}</td></tr>
    <tr><th>Period</th><td>${monthName} ${payment.year}</td></tr>
    <tr><th>Paid on</th><td>${payment.paidDate ? new Date(payment.paidDate).toLocaleDateString() : ''}</td></tr>
    <tr><th>Method</th><td>${escapeHtml(payment.method || '—')}</td></tr>
    <tr><th>Receipt ID</th><td>${payment.id}</td></tr>
  </table>
  <p class="muted" style="margin-top:28px">Generated by Tusion</p>
</body></html>`;
    res.setHeader('Content-Type', 'text/html');
    return res.send(html);
  }

  const pdf = await buildReceiptPdf(receiptPayload);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="receipt-${payment.student?.name || 'fee'}-${payment.year}-${payment.month}.pdf"`
  );
  res.send(pdf);
});

const bulkMarkPaid = asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  const method = req.body.method || 'UPI';
  if (!ids.length) {
    res.status(400);
    throw new Error('Select at least one payment');
  }
  if (ids.length > 100) {
    res.status(400);
    throw new Error('Bulk mark paid is limited to 100 records');
  }

  const payments = await prisma.payment.findMany({
    where: { tenantId: req.tenantId, id: { in: ids }, status: { not: 'paid' } },
    include: { student: true },
  });

  let marked = 0;
  for (const payment of payments) {
    const paid = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'paid',
        paidAmount: payment.amount,
        paidDate: new Date(),
        method,
      },
    });
    const receiptSent = await emailReceipt(req, paid, payment.student);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { receiptSent },
    });
    marked += 1;
  }

  res.json({ ok: true, marked, skipped: ids.length - marked });
});

const bulkRemind = asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String).filter(Boolean) : [];
  if (!ids.length) {
    res.status(400);
    throw new Error('Select at least one payment');
  }
  if (ids.length > 100) {
    res.status(400);
    throw new Error('Bulk reminders are limited to 100 records');
  }

  const { tenant, fee } = await loadTenantFeeSettings(req.tenantId);
  const payments = await prisma.payment.findMany({
    where: {
      tenantId: req.tenantId,
      id: { in: ids },
      status: { in: UNPAID },
    },
    include: { student: true },
  });

  let sent = 0;
  let skipped = 0;
  for (const payment of payments) {
    const to = notificationEmail(payment.student);
    const phone = payment.student?.parentPhone || payment.student?.phone;
    if (!to && !phone) {
      skipped += 1;
      continue;
    }

    let emailed = false;
    if (to) {
      const result = await emailService.sendOverdueReminderEmail(to, {
        tenantId: req.tenantId,
        studentName: payment.student?.name,
        amount: outstandingOf(payment),
        month: payment.month,
        year: payment.year,
        dueDate: payment.dueDate,
      });
      emailed = Boolean(result?.sent || result?.reason === 'email disabled');
    }

    let messaged = false;
    if (phone) {
      const link = await buildPayLinkForPayment(payment, tenant);
      const message = [
        `Fee of ₹${outstandingOf(payment).toLocaleString('en-IN')} for ${monthLabel(payment.month, payment.year)} is due.`,
        fee.upiId ? `Pay via UPI: ${fee.upiId}` : 'Please pay at the centre.',
        link.upiUrl ? `Open UPI: ${link.upiUrl}` : '',
        `— ${fee.payeeName}`,
      ]
        .filter(Boolean)
        .join('\n');
      const results = await messagingService.notifyParent({
    tenantId: req.tenantId,
        phone,
        subject: `Fee reminder · ${payment.student?.name || 'Student'}`,
        message,
        prefer: 'whatsapp',
      });
      messaged = results.some((r) => r?.sent || r?.reason === 'whatsapp disabled' || r?.reason === 'sms disabled');
    }

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        lastReminderSentAt: new Date(),
        reminderCount: (payment.reminderCount || 0) + 1,
        status: payment.status === 'pending' && payment.dueDate < new Date() ? 'overdue' : payment.status,
      },
    });
    if (emailed || messaged) sent += 1;
    else skipped += 1;
  }

  res.json({ ok: true, reminded: sent, skipped, upiConfigured: Boolean(fee.upiId) });
});

const recordPartialPayment = asyncHandler(async (req, res) => {
  const payment = await prisma.payment.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
    include: { student: true },
  });
  if (!payment) {
    res.status(404);
    throw new Error('Payment not found');
  }
  if (payment.status === 'paid') {
    res.status(400);
    throw new Error('This fee is already fully paid');
  }
  const add = Number(req.body.amount);
  if (!Number.isFinite(add) || add <= 0) {
    res.status(400);
    throw new Error('Partial amount must be greater than zero');
  }
  const paidAmount = Math.min(Number(payment.amount), Number(payment.paidAmount || 0) + add);
  const fullyPaid = paidAmount >= Number(payment.amount);
  // A part payment does not make a late fee on time again.
  const openStatus = payment.status === 'overdue' ? 'overdue' : 'partial';
  const updated = await prisma.payment.update({
    where: { id: payment.id },
    data: {
      paidAmount,
      status: fullyPaid ? 'paid' : openStatus,
      paidDate: fullyPaid ? new Date() : payment.paidDate,
      method: req.body.method || payment.method,
    },
    include: { student: true },
  });
  res.json(toApi(updated));
});

module.exports = {
  getPayments,
  createPayment,
  markPaid,
  updatePayment,
  deletePayment,
  getReceipt,
  bulkMarkPaid,
  bulkRemind,
  getFeeCollectionSettings,
  updateFeeCollectionSettings,
  sendPayLink,
  getFamilyDues,
  recordPartialPayment,
};
