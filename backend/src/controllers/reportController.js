const PDFDocument = require('pdfkit');
const { prisma, masterPrisma } = require('../config/db');
const { studentWhere } = require('../utils/studentQuery');
const asyncHandler = require('../utils/asyncHandler');

function toCsv(rows, headers) {
  const escape = (v) => {
    const s = v == null ? '' : String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(','));
  }
  return lines.join('\n');
}

function toExcelXml(rows, headers) {
  const cell = (value) =>
    `<Cell><Data ss:Type="String">${String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')}</Data></Cell>`;
  const body = [
    `<Row>${headers.map((h) => cell(h)).join('')}</Row>`,
    ...rows.map((row) => `<Row>${headers.map((h) => cell(row[h])).join('')}</Row>`),
  ].join('');
  return `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Report"><Table>${body}</Table></Worksheet></Workbook>`;
}

function sendPdf(res, filename, title, rows, headers) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  const doc = new PDFDocument({ margin: 36, size: 'A4' });
  doc.pipe(res);
  doc.fontSize(14).text(title);
  doc.moveDown();
  doc.fontSize(8);
  for (const row of rows) {
    doc.text(headers.map((h) => `${h}: ${row[h] ?? ''}`).join(' | '));
  }
  doc.end();
}

function sendTabular(req, res, { filename, title, rows, headers }) {
  const format = String(req.query.format || '').toLowerCase();
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    return res.send(toCsv(rows, headers));
  }
  if (format === 'xlsx' || format === 'excel') {
    res.setHeader('Content-Type', 'application/vnd.ms-excel');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.xls"`);
    return res.send(toExcelXml(rows, headers));
  }
  if (format === 'pdf') {
    return sendPdf(res, `${filename}.pdf`, title, rows, headers);
  }
  return null;
}

const feesReport = asyncHandler(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const month = req.query.month ? Number(req.query.month) : null;
  const where = { tenantId: req.tenantId, year };
  if (month) where.month = month;

  const payments = await prisma.payment.findMany({
    where,
    include: {
      student: { select: { id: true, name: true, grade: true, batch: true, email: true, parentPhone: true } },
    },
    orderBy: [{ month: 'asc' }, { year: 'asc' }],
  });

  const rows = payments.map((p) => ({
    student: p.student?.name || '',
    grade: p.student?.grade || '',
    batch: p.student?.batch || '',
    month: p.month,
    year: p.year,
    amount: p.amount,
    paidAmount: p.status === 'paid' ? p.amount : p.paidAmount || 0,
    status: p.status,
    dueDate: p.dueDate ? new Date(p.dueDate).toISOString().slice(0, 10) : '',
    paidDate: p.paidDate ? new Date(p.paidDate).toISOString().slice(0, 10) : '',
    method: p.method || '',
  }));

  const wantGst = req.query.gst === '1' || req.query.view === 'gst';

  if (!wantGst) {
    const exported = sendTabular(req, res, {
      filename: `fees-${year}`,
      title: `Fee report ${year}`,
      rows,
      headers: ['student', 'grade', 'batch', 'month', 'year', 'amount', 'paidAmount', 'status', 'dueDate', 'paidDate', 'method'],
    });
    if (exported) return exported;
  }

  const collected = rows.reduce((s, r) => s + Number(r.paidAmount), 0);
  const pending = rows
    .filter((r) => r.status !== 'paid')
    .reduce((s, r) => s + Number(r.amount || 0) - Number(r.paidAmount), 0);
  const summary = {
    total: rows.length,
    collected,
    pending,
    overdueCount: rows.filter((r) => r.status === 'overdue').length,
  };

  // Optional GST-style year summary (tax is advisory — centres set gstRate)
  if (wantGst) {
    const tenant = await masterPrisma.tenant.findUnique({
      where: { id: req.tenantId },
      select: { name: true, settings: true, branding: true },
    });
    const gstRate = Number(tenant?.settings?.feeCollection?.gstRate ?? req.query.gstRate ?? 0) || 0;
    const gstin = String(tenant?.settings?.feeCollection?.gstin || tenant?.branding?.gstin || '').trim();
    const taxable = collected;
    const gstAmount = gstRate ? Math.round((taxable * gstRate) / (100 + gstRate) * 100) / 100 : 0;
    const taxableValue = Math.round((taxable - gstAmount) * 100) / 100;
    const byMonth = {};
    for (const r of rows.filter((x) => x.paidAmount > 0)) {
      const key = String(r.month);
      byMonth[key] = (byMonth[key] || 0) + Number(r.paidAmount);
    }
    if (req.query.format === 'csv') {
      const gstRows = Object.keys(byMonth)
        .sort((a, b) => Number(a) - Number(b))
        .map((m) => {
          const amt = byMonth[m];
          const g = gstRate ? Math.round((amt * gstRate) / (100 + gstRate) * 100) / 100 : 0;
          return {
            month: m,
            year,
            gross: amt,
            taxable: Math.round((amt - g) * 100) / 100,
            gst: g,
            gstRate,
            gstin,
          };
        });
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="gst-fees-${year}.csv"`);
      return res.send(toCsv(gstRows, ['month', 'year', 'gross', 'taxable', 'gst', 'gstRate', 'gstin']));
    }
    return res.json({
      year,
      centre: tenant?.name || '',
      gstin,
      gstRate,
      summary: { ...summary, taxableValue, gstAmount, grossCollected: collected },
      byMonth,
      rows,
    });
  }

  res.json({ year, month, summary, rows });
});

const attendanceReport = asyncHandler(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const month = Number(req.query.month) || new Date().getMonth() + 1;
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);

  const records = await prisma.attendance.findMany({
    where: {
      tenantId: req.tenantId,
      date: { gte: start, lt: end },
    },
    include: { student: { select: { id: true, name: true, grade: true, batch: true } } },
  });

  const byStudent = {};
  for (const r of records) {
    const id = String(r.student?.id || r.studentId);
    if (!byStudent[id]) {
      byStudent[id] = {
        student: r.student?.name || '',
        grade: r.student?.grade || '',
        batch: r.student?.batch || '',
        present: 0,
        absent: 0,
        late: 0,
        total: 0,
      };
    }
    byStudent[id].total += 1;
    if (r.status === 'present') byStudent[id].present += 1;
    else if (r.status === 'late') byStudent[id].late += 1;
    else byStudent[id].absent += 1;
  }

  const rows = Object.values(byStudent).map((r) => ({
    ...r,
    attendancePercent: r.total ? Math.round((r.present / r.total) * 100) : 0,
  }));

  const attendanceExport = sendTabular(req, res, {
    filename: `attendance-${year}-${month}`,
    title: `Attendance report ${year}-${month}`,
    rows,
    headers: ['student', 'grade', 'batch', 'present', 'absent', 'late', 'total', 'attendancePercent'],
  });
  if (attendanceExport) return attendanceExport;

  res.json({ year, month, rows });
});

const studentsExport = asyncHandler(async (req, res) => {
  const students = await prisma.student.findMany({
    where: studentWhere({ tenantId: req.tenantId }),
    orderBy: { name: 'asc' },
  });
  const rows = students.map((s) => ({
    name: s.name,
    email: s.email || '',
    phone: s.phone || '',
    parentName: s.parentName || '',
    parentEmail: s.parentEmail || '',
    parentPhone: s.parentPhone || '',
    grade: s.grade || '',
    batch: s.batch || '',
    monthlyFee: s.monthlyFee,
    status: s.status,
  }));

  const studentExport = sendTabular(req, res, {
    filename: 'students',
    title: 'Student report',
    rows,
    headers: [
      'name',
      'email',
      'phone',
      'parentName',
      'parentEmail',
      'parentPhone',
      'grade',
      'batch',
      'monthlyFee',
      'status',
    ],
  });
  if (studentExport) return studentExport;
  res.json({ rows });
});

const overviewReport = asyncHandler(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const month = Number(req.query.month) || new Date().getMonth() + 1;
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);

  const [payments, attendance, studentsCount, leadModule] = await Promise.all([
    prisma.payment.findMany({
      where: { tenantId: req.tenantId, year, month },
      select: { amount: true, status: true },
    }),
    prisma.attendance.findMany({
      where: { tenantId: req.tenantId, date: { gte: start, lt: end } },
      select: { status: true },
    }),
    prisma.student.count({
      where: studentWhere({ tenantId: req.tenantId, status: 'active' }),
    }),
    prisma.customModule.findFirst({
      where: {
        tenantId: req.tenantId,
        OR: [{ slug: 'leads' }, { systemKey: 'catalog:leads' }],
      },
      select: { id: true },
    }),
  ]);

  const collected = payments
    .filter((p) => p.status === 'paid')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const pending = payments
    .filter((p) => p.status === 'pending' || p.status === 'overdue')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const overdueCount = payments.filter((p) => p.status === 'overdue').length;

  const attTotal = attendance.length;
  const attPresent = attendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attendancePercent = attTotal ? Math.round((attPresent / attTotal) * 100) : 0;

  let leads = {
    total: 0,
    byStatus: {},
    won: 0,
    converted: 0,
    conversionRate: 0,
  };

  if (leadModule) {
    const records = await prisma.record.findMany({
      where: { tenantId: req.tenantId, moduleId: leadModule.id },
      select: { values: true },
    });
    leads.total = records.length;
    for (const r of records) {
      const status = String(r.values?.status || 'New');
      leads.byStatus[status] = (leads.byStatus[status] || 0) + 1;
      if (status === 'Won' || r.values?.converted_student_id) leads.won += 1;
      if (r.values?.converted_student_id) leads.converted += 1;
    }
    leads.conversionRate = leads.total
      ? Math.round((leads.converted / leads.total) * 100)
      : 0;
  }

  res.json({
    year,
    month,
    fees: {
      collected,
      pending,
      overdueCount,
      invoiceCount: payments.length,
    },
    attendance: {
      percent: attendancePercent,
      present: attPresent,
      total: attTotal,
    },
    students: { active: studentsCount },
    leads,
  });
});

module.exports = { feesReport, attendanceReport, studentsExport, overviewReport };
