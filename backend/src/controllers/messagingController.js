const { prisma, masterPrisma } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { studentWhere } = require('../utils/studentQuery');
const { writeAudit } = require('../utils/audit');
const {
  MESSAGE_TEMPLATES,
  getTemplate,
  fillTemplate,
} = require('../constants/messageTemplates');
const {
  sendWhatsApp,
  sendSms,
  isWhatsAppEnabled,
  isSmsEnabled,
  normalizePhone,
} = require('../services/messagingService');

function userIdOf(user) {
  return user?.id ?? user?._id ?? null;
}

async function loadTenantSettings(tenantId) {
  const tenant = await masterPrisma.tenant.findUnique({
    where: { id: tenantId },
    select: { name: true, settings: true },
  });
  return tenant;
}

const listTemplates = asyncHandler(async (req, res) => {
  const tenant = await loadTenantSettings(req.tenantId);
  const settings = tenant?.settings || {};
  res.json({
    templates: MESSAGE_TEMPLATES,
    channels: {
      whatsapp: isWhatsAppEnabled(settings),
      sms: isSmsEnabled(settings),
    },
  });
});

const sendQuickMessage = asyncHandler(async (req, res) => {
  const templateId = String(req.body.templateId || 'custom').trim();
  const channel = String(req.body.channel || 'whatsapp').toLowerCase();
  const studentId = req.body.studentId ? String(req.body.studentId) : null;
  const phoneOverride = req.body.phone ? String(req.body.phone).trim() : '';
  const vars = req.body.vars && typeof req.body.vars === 'object' ? req.body.vars : {};
  const customBody = req.body.body != null ? String(req.body.body) : null;

  const template = getTemplate(templateId);
  if (!template && templateId !== 'custom') {
    res.status(400);
    throw new Error('Unknown template');
  }

  let student = null;
  if (studentId) {
    student = await prisma.student.findFirst({
      where: studentWhere({ id: studentId, tenantId: req.tenantId }),
    });
    if (!student) {
      res.status(404);
      throw new Error('Student not found');
    }
  }

  const tenant = await loadTenantSettings(req.tenantId);
  const settings = tenant?.settings || {};

  const now = new Date();
  const merged = {
    parentName: student?.parentName || 'Parent',
    studentName: student?.name || '',
    amount: student?.monthlyFee ?? '',
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    date: now.toLocaleDateString('en-IN'),
    centreName: tenant?.name || 'Centre',
    ...vars,
  };

  const useMetaTemplateEarly = Boolean(req.body.metaName || req.body.useMetaTemplate);
  const rawBody =
    customBody != null && customBody !== ''
      ? customBody
      : template?.body || '';
  const body = fillTemplate(rawBody, merged).trim();
  if (!body && !useMetaTemplateEarly) {
    res.status(400);
    throw new Error('Message body is required');
  }

  const phone =
    phoneOverride ||
    student?.parentPhone ||
    student?.phone ||
    '';
  if (!normalizePhone(phone)) {
    res.status(400);
    throw new Error('Phone number is required');
  }

  const useMetaTemplate = Boolean(req.body.metaName || req.body.useMetaTemplate);
  let metaName = req.body.metaName ? String(req.body.metaName) : '';
  let metaLanguage = String(req.body.metaLanguage || 'en');
  const templateParams = Array.isArray(req.body.templateParams) ? req.body.templateParams : [];

  if (useMetaTemplate && !metaName) {
    const map = settings.channelTemplates || {};
    const codeGuess =
      templateId === 'fee_due'
        ? 'wa_fee_reminder'
        : templateId === 'absent'
          ? 'wa_absent'
          : templateId === 'announcement'
            ? 'wa_announcement'
            : '';
    if (codeGuess && map[codeGuess]?.metaName) {
      metaName = map[codeGuess].metaName;
      metaLanguage = map[codeGuess].metaLanguage || metaLanguage;
    }
  }

  const sendOpts = { tenantSettings: settings };
  let result;
  if (channel === 'sms') {
    result = await sendSms({ to: phone, body, ...sendOpts });
  } else if (channel === 'both') {
    const wa = await sendWhatsApp({
      to: phone,
      body,
      templateName: metaName || undefined,
      languageCode: metaLanguage,
      templateParams:
        templateParams.length > 0
          ? templateParams
          : [merged.studentName, merged.amount, merged.date].filter(Boolean),
      ...sendOpts,
    });
    const sms = await sendSms({ to: phone, body, ...sendOpts });
    result = { whatsapp: wa, sms };
  } else {
    result = await sendWhatsApp({
      to: phone,
      body,
      templateName: metaName || undefined,
      languageCode: metaLanguage,
      templateParams:
        templateParams.length > 0
          ? templateParams
          : [merged.studentName, merged.amount, merged.date].filter(Boolean),
      ...sendOpts,
    });
  }

  await writeAudit({
    tenantId: req.tenantId,
    userId: userIdOf(req.user),
    action: 'message.quick_send',
    entityType: student ? 'Student' : 'Message',
    entityId: student?.id || null,
    meta: {
      templateId,
      channel,
      phone: normalizePhone(phone),
      metaName: metaName || null,
    },
  });

  res.json({
    ok: true,
    preview: body,
    result,
    metaTemplate: metaName || null,
    note:
      !isWhatsAppEnabled(settings) && channel !== 'sms'
        ? 'WhatsApp is not connected — add API keys in Settings → Integrations (message logged only)'
        : !isSmsEnabled(settings) && channel === 'sms'
          ? 'SMS is not connected — add API keys in Settings → Integrations (message logged only)'
          : undefined,
  });
});

const listMessageHistory = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  const logs = await prisma.auditLog.findMany({
    where: {
      tenantId: req.tenantId,
      action: { startsWith: 'message.' },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  res.json({
    items: logs.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      meta: log.meta,
      createdAt: log.createdAt,
      user: log.user,
    })),
  });
});

module.exports = { listTemplates, sendQuickMessage, listMessageHistory };
