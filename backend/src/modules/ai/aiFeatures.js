const { prisma } = require('../../config/db');
const { studentWhere } = require('../../utils/studentQuery');
const { analyzeStudentProgress, buildStudentStats } = require('../../services/aiService');
const { generateText } = require('../../integrations/ai/geminiAdapter');
const { toApi } = require('../../utils/toApi');

function monthRange(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 1);
  return { start, end };
}

async function improveStudentAnalysis(tenantId, studentId) {
  const student = await prisma.student.findFirst({
    where: studentWhere({ id: studentId, tenantId }),
  });
  if (!student) return null;
  const result = await analyzeStudentProgress(toApi(student), tenantId);
  const stats = result.stats || (await buildStudentStats({ ...toApi(student), tenantId }));
  const attention = [];
  if (stats.attendanceRate != null && stats.attendanceRate < 75) attention.push('Attendance is below 75%.');
  if (stats.overdue > 0) attention.push('There are overdue fee periods.');
  if (stats.taskCompletionRate != null && stats.taskCompletionRate < 50) {
    attention.push('Task completion is low.');
  }
  return {
    ...result,
    attention,
    weakAreas: attention,
    needsAttention: attention.length > 0,
  };
}

async function attendanceRisk(tenantId) {
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const records = await prisma.attendance.findMany({
    where: { tenantId, date: { gte: since } },
    include: { student: { select: { id: true, name: true, status: true, deletedAt: true } } },
  });
  const byStudent = {};
  for (const row of records) {
    if (!row.student || row.student.deletedAt) continue;
    const id = row.student.id;
    if (!byStudent[id]) {
      byStudent[id] = { studentId: id, name: row.student.name, present: 0, absent: 0, late: 0, total: 0 };
    }
    byStudent[id].total += 1;
    if (row.status === 'present') byStudent[id].present += 1;
    else if (row.status === 'late') byStudent[id].late += 1;
    else byStudent[id].absent += 1;
  }
  const students = Object.values(byStudent).map((row) => {
    const rate = row.total ? Math.round((row.present / row.total) * 100) : 0;
    let risk = 'low';
    if (rate < 60 || row.absent >= 6) risk = 'high';
    else if (rate < 80 || row.absent >= 3) risk = 'medium';
    return {
      ...row,
      attendanceRate: rate,
      risk,
      followUp: risk === 'low' ? 'No action needed' : 'Contact parent and review recent absences',
    };
  });
  students.sort((a, b) => a.attendanceRate - b.attendanceRate);
  const summary = {
    high: students.filter((s) => s.risk === 'high').length,
    medium: students.filter((s) => s.risk === 'medium').length,
    low: students.filter((s) => s.risk === 'low').length,
  };
  const ai = await generateText(
    `Summarise attendance risk for a tuition centre. Do not invent students.\n${JSON.stringify({ summary, top: students.slice(0, 8) })}`
  );
  return { summary, students: students.slice(0, 50), insight: ai.text, aiGenerated: ai.aiGenerated };
}

async function feeInsights(tenantId) {
  const now = new Date();
  const payments = await prisma.payment.findMany({
    where: { tenantId, year: now.getFullYear() },
    include: { student: { select: { id: true, name: true } } },
  });
  const pending = payments.filter((p) => p.status === 'pending' || p.status === 'partial');
  const overdue = payments.filter((p) => p.status === 'overdue');
  const paid = payments.filter((p) => p.status === 'paid');
  const collected = paid.reduce((s, p) => s + Number(p.paidAmount || p.amount || 0), 0);
  const outstanding = [...pending, ...overdue].reduce(
    (s, p) => s + Math.max(0, Number(p.amount) - Number(p.paidAmount || 0)),
    0
  );
  const followUp = [...overdue, ...pending].slice(0, 20).map((p) => ({
    student: p.student?.name || '',
    month: p.month,
    year: p.year,
    amount: p.amount,
    paidAmount: p.paidAmount || 0,
    status: p.status,
  }));
  const ai = await generateText(
    `Write fee collection insights for a tuition centre using only this data:\n${JSON.stringify({
      collected,
      outstanding,
      overdueCount: overdue.length,
      pendingCount: pending.length,
    })}`
  );
  return {
    collected,
    outstanding,
    overdueCount: overdue.length,
    pendingCount: pending.length,
    followUp,
    insight: ai.text,
    aiGenerated: ai.aiGenerated,
  };
}

const ASSISTANT_INTENTS = [
  {
    id: 'students_joined_month',
    match: /joined this month|new students|admissions? this month/i,
    run: async (tenantId) => {
      const { start, end } = monthRange();
      const count = await prisma.student.count({
        where: studentWhere({ tenantId, joinDate: { gte: start, lt: end } }),
      });
      return { answer: `${count} student(s) joined this month.`, data: { count } };
    },
  },
  {
    id: 'pending_fees',
    match: /pending fees|unpaid fees|fees pending/i,
    run: async (tenantId) => {
      const count = await prisma.payment.count({
        where: { tenantId, status: { in: ['pending', 'overdue', 'partial'] } },
      });
      return { answer: `${count} fee record(s) are pending, partial, or overdue.`, data: { count } };
    },
  },
  {
    id: 'low_attendance_batch',
    match: /batch has low attendance|low attendance/i,
    run: async (tenantId) => {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const rows = await prisma.attendance.findMany({
        where: { tenantId, date: { gte: since } },
        include: { student: { select: { batch: true } } },
      });
      const byBatch = {};
      for (const row of rows) {
        const batch = row.student?.batch || 'Unassigned';
        if (!byBatch[batch]) byBatch[batch] = { present: 0, total: 0 };
        byBatch[batch].total += 1;
        if (row.status === 'present' || row.status === 'late') byBatch[batch].present += 1;
      }
      const ranked = Object.entries(byBatch)
        .map(([batch, v]) => ({
          batch,
          rate: v.total ? Math.round((v.present / v.total) * 100) : 0,
        }))
        .sort((a, b) => a.rate - b.rate);
      const lowest = ranked[0];
      return {
        answer: lowest
          ? `${lowest.batch} has the lowest attendance at ${lowest.rate}%.`
          : 'No attendance records found for the last 30 days.',
        data: { batches: ranked.slice(0, 8) },
      };
    },
  },
  {
    id: 'inactive_students',
    match: /inactive students|how many students are inactive/i,
    run: async (tenantId) => {
      const count = await prisma.student.count({
        where: studentWhere({ tenantId, status: 'inactive' }),
      });
      return { answer: `${count} student(s) are inactive.`, data: { count } };
    },
  },
  {
    id: 'admission_summary',
    match: /admission summary|this month.?s admission/i,
    run: async (tenantId) => {
      const { start, end } = monthRange();
      const [joined, active] = await Promise.all([
        prisma.student.count({ where: studentWhere({ tenantId, joinDate: { gte: start, lt: end } }) }),
        prisma.student.count({ where: studentWhere({ tenantId, status: 'active' }) }),
      ]);
      return {
        answer: `This month ${joined} student(s) joined. ${active} student(s) are currently active.`,
        data: { joined, active },
      };
    },
  },
];

async function askAssistant(tenantId, question) {
  const q = String(question || '').trim();
  if (!q) {
    const err = new Error('Question is required');
    err.statusCode = 400;
    throw err;
  }
  if (/\b(select|insert|update|delete|drop|alter)\b/i.test(q)) {
    const err = new Error('Ask a CRM question. Direct database queries are not allowed.');
    err.statusCode = 400;
    throw err;
  }
  const intent = ASSISTANT_INTENTS.find((item) => item.match.test(q));
  if (!intent) {
    return {
      intent: null,
      answer:
        'I can answer approved questions such as students joined this month, pending fees, low attendance batches, inactive students, and admission summary.',
      data: {},
    };
  }
  const result = await intent.run(tenantId);
  return { intent: intent.id, ...result };
}

async function generateReport(tenantId, type) {
  const kind = String(type || 'students');
  if (kind === 'attendance') return attendanceRisk(tenantId);
  if (kind === 'fees') return feeInsights(tenantId);
  if (kind === 'admissions') {
    return askAssistant(tenantId, 'admission summary');
  }
  const students = await prisma.student.findMany({
    where: studentWhere({ tenantId }),
    select: { name: true, grade: true, status: true, monthlyFee: true },
    take: 200,
  });
  return { type: 'students', rows: students };
}

async function draftEmail({ purpose, context }) {
  const ai = await generateText(
    `Draft a professional tuition-centre email. Purpose: ${purpose}. Context: ${JSON.stringify(
      context || {}
    )}. Do not invent fees or names that are not in the context. Return subject and body.`
  );
  return {
    draft: ai.text,
    aiGenerated: ai.aiGenerated,
    requiresConfirmation: true,
  };
}

function chunkText(text, size = 1200) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const chunks = [];
  for (let i = 0; i < clean.length; i += size) chunks.push(clean.slice(i, i + size));
  return chunks;
}

async function answerDocument(document, question) {
  const chunks = chunkText(document.extractedText || '');
  const q = String(question || '').toLowerCase();
  const ranked = chunks
    .map((chunk) => ({
      chunk,
      score: q.split(/\W+/).filter((w) => w.length > 3 && chunk.toLowerCase().includes(w)).length,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((row) => row.chunk);
  const ai = await generateText(
    `Answer using only these document excerpts. If the answer is not present, say you cannot find it.\nQuestion: ${question}\nExcerpts:\n${ranked.join('\n---\n')}`
  );
  return { answer: ai.text, aiGenerated: ai.aiGenerated, excerptsUsed: ranked.length };
}

module.exports = {
  improveStudentAnalysis,
  attendanceRisk,
  feeInsights,
  askAssistant,
  generateReport,
  draftEmail,
  answerDocument,
};
