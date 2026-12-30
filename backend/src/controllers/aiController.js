const fs = require('fs');
const path = require('path');
const { prisma } = require('../config/db');
const { toApi, toApiList } = require('../utils/toApi');
const asyncHandler = require('../utils/asyncHandler');
const emailService = require('../services/emailService');
const {
  improveStudentAnalysis,
  attendanceRisk,
  feeInsights,
  askAssistant,
  generateReport,
  draftEmail,
  answerDocument,
} = require('../modules/ai/aiFeatures');
const { masterPrisma } = require('../config/db');

async function recordUsage(tenantId, metric) {
  try {
    await masterPrisma.usageRecord.create({
      data: { tenantId, metric, value: 1, period: new Date().toISOString().slice(0, 7) },
    });
  } catch {
    /* usage must not break AI */
  }
}

const studentAnalysis = asyncHandler(async (req, res) => {
  const result = await improveStudentAnalysis(req.tenantId, req.params.id);
  if (!result) {
    res.status(404);
    throw new Error('Student not found');
  }
  await recordUsage(req.tenantId, 'ai.student_analysis');
  res.json(result);
});

const getAttendanceRisk = asyncHandler(async (req, res) => {
  const result = await attendanceRisk(req.tenantId);
  await recordUsage(req.tenantId, 'ai.attendance_risk');
  res.json(result);
});

const getFeeInsights = asyncHandler(async (req, res) => {
  const result = await feeInsights(req.tenantId);
  await recordUsage(req.tenantId, 'ai.fee_insights');
  res.json(result);
});

const assistant = asyncHandler(async (req, res) => {
  const result = await askAssistant(req.tenantId, req.body.question);
  await recordUsage(req.tenantId, 'ai.assistant');
  res.json(result);
});

const report = asyncHandler(async (req, res) => {
  const result = await generateReport(req.tenantId, req.body.type || req.query.type);
  await recordUsage(req.tenantId, 'ai.report');
  res.json(result);
});

const createEmailDraft = asyncHandler(async (req, res) => {
  const result = await draftEmail({
    purpose: req.body.purpose || 'general announcement',
    context: req.body.context || {},
  });
  await recordUsage(req.tenantId, 'ai.email_draft');
  res.json(result);
});

const sendEmailDraft = asyncHandler(async (req, res) => {
  if (req.body.confirm !== true) {
    res.status(400);
    throw new Error('Confirm send before delivering this email');
  }
  const to = String(req.body.to || '').trim();
  const subject = String(req.body.subject || 'Message from your centre');
  const body = String(req.body.body || '');
  if (!to || !body) {
    res.status(400);
    throw new Error('Recipient and body are required');
  }
  const sent = await emailService.sendMail
    ? await emailService.sendMail(to, { subject, html: `<p>${body.replace(/\n/g, '<br/>')}</p>` })
    : { sent: false };
  res.json({ sent: Boolean(sent?.sent) });
});

const uploadDocument = asyncHandler(async (req, res) => {
  const title = String(req.body.title || req.body.fileName || 'Document').trim();
  const fileName = String(req.body.fileName || 'document.txt');
  const text = String(req.body.text || req.body.extractedText || '');
  if (!text) {
    res.status(400);
    throw new Error('Document text is required');
  }
  const dir = path.join(__dirname, '../../uploads', req.tenantId);
  fs.mkdirSync(dir, { recursive: true });
  const storagePath = path.join(dir, `${Date.now()}-${fileName.replace(/[^\w.\-]+/g, '_')}`);
  fs.writeFileSync(storagePath, text, 'utf8');
  const doc = await prisma.tenantDocument.create({
    data: {
      tenantId: req.tenantId,
      title,
      fileName,
      mimeType: req.body.mimeType || 'text/plain',
      storagePath,
      extractedText: text.slice(0, 200000),
      uploadedById: req.user.id,
    },
  });
  res.status(201).json({ document: toApi({ ...doc, extractedText: undefined, storagePath: undefined }) });
});

const listDocuments = asyncHandler(async (req, res) => {
  const docs = await prisma.tenantDocument.findMany({
    where: { tenantId: req.tenantId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, title: true, fileName: true, createdAt: true },
  });
  res.json({ documents: toApiList(docs) });
});

const askDocument = asyncHandler(async (req, res) => {
  const doc = await prisma.tenantDocument.findFirst({
    where: { id: req.params.id, tenantId: req.tenantId },
  });
  if (!doc) {
    res.status(404);
    throw new Error('Document not found');
  }
  const result = await answerDocument(doc, req.body.question);
  await recordUsage(req.tenantId, 'ai.document_qa');
  res.json(result);
});

module.exports = {
  studentAnalysis,
  getAttendanceRisk,
  getFeeInsights,
  assistant,
  report,
  createEmailDraft,
  sendEmailDraft,
  uploadDocument,
  listDocuments,
  askDocument,
};
