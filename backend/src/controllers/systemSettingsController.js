const asyncHandler = require('../utils/asyncHandler');
const { masterPrisma: prisma, prisma: tenantPrisma } = require('../config/db');
const { toApi } = require('../utils/toApi');
const { publicTenant } = require('../utils/publicSettings');
const { readTenantSettings, writeTenantSettings } = require('../utils/tenantSettingsList');
const { writeAudit } = require('../utils/audit');
const {
  EMAIL_TEMPLATE_CATALOG,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_NOTIFICATIONS,
  getEmailTemplate,
} = require('../constants/emailTemplateCatalog');
const {
  PERMISSION_CATALOG,
  ROLE_KEYS,
  DEFAULT_REMINDER_RULES,
  DEFAULT_BACKUP,
  DEFAULT_CUSTOM_DOMAIN,
  DEFAULT_STORAGE,
  DEFAULT_AI_DIGEST,
  DEFAULT_RECEIPT_TEMPLATE,
  mergeRolePermissions,
  mergeChannelTemplates,
  getChannelTemplate,
  normalizeBranches,
} = require('../constants/systemExtras');
const {
  isWhatsAppEnabled,
  isSmsEnabled,
  publicMessagingApis,
} = require('../services/messagingService');

function emailEnabled() {
  return String(process.env.EMAIL_ENABLED || '').toLowerCase() === 'true' && Boolean(process.env.SMTP_HOST);
}

function aiEnabled() {
  return String(process.env.AI_ENABLED || '').toLowerCase() === 'true' && Boolean(process.env.GEMINI_API_KEY);
}

function razorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function cashfreeConfigured() {
  return Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);
}

function googleAuthConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID);
}

function mergeFlags(stored = {}) {
  return DEFAULT_FEATURE_FLAGS.map((f) => ({
    ...f,
    enabled: stored[f.key] != null ? Boolean(stored[f.key]) : f.defaultOn,
  }));
}

function mergeNotifications(stored = {}) {
  return DEFAULT_NOTIFICATIONS.map((n) => ({
    ...n,
    enabled: stored[n.key] != null ? Boolean(stored[n.key]) : n.defaultOn,
  }));
}

function mergeEmailTemplates(overrides = {}) {
  return EMAIL_TEMPLATE_CATALOG.map((t) => {
    const o = overrides[t.code] || {};
    return {
      ...t,
      subject: o.subject != null ? o.subject : t.defaultSubject,
      body: o.body != null ? o.body : t.defaultBody,
      status: o.status === 'inactive' ? 'inactive' : 'active',
      customized: Boolean(o.subject || o.body || o.status),
    };
  });
}

const getOverview = asyncHandler(async (req, res) => {
  const branding = req.tenant?.branding || {};
  const settings = req.tenant?.settings || {};

  res.json({
    tenant: {
      id: req.tenant.id,
      name: req.tenant.name,
      slug: req.tenant.slug,
      businessCategory: req.tenant.businessCategory,
      status: req.tenant.status,
    },
    branding: {
      productName: branding.productName || 'Tusion',
      companyName: branding.companyName || req.tenant.name || '',
      legalName: branding.legalName || '',
      supportEmail: branding.supportEmail || '',
      supportPhone: branding.supportPhone || '',
      websiteUrl: branding.websiteUrl || '',
      logoUrl: branding.logoUrl || '',
      faviconUrl: branding.faviconUrl || '',
      addressLine1: branding.addressLine1 || '',
      addressLine2: branding.addressLine2 || '',
      city: branding.city || '',
      region: branding.region || '',
      postalCode: branding.postalCode || '',
      country: branding.country || 'India',
      tagline: branding.tagline || '',
      gstin: branding.gstin || '',
      receiptFooter: branding.receiptFooter || '',
    },
    api: {
      webhookUrl: settings.api?.webhookUrl || '',
      webhooksEnabled: settings.api?.webhooksEnabled === true,
      publicFormsEnabled: settings.parentPortal?.enabled !== false,
    },
    localization: {
      timeZone: settings.timeZone || 'Asia/Kolkata',
      language: settings.language || 'en-US',
      currencyLocale: settings.currencyLocale || 'India',
      currency: settings.currency || 'INR',
      dateFormat: settings.dateFormat || 'DD/MM/YYYY',
    },
    featureFlags: mergeFlags(settings.featureFlags),
    notifications: mergeNotifications(settings.notifications),
    workCalendar: {
      weekStartsOn: settings.workCalendar?.weekStartsOn ?? 1,
      workingDays: settings.workCalendar?.workingDays || [1, 2, 3, 4, 5, 6],
      openTime: settings.workCalendar?.openTime || '09:00',
      closeTime: settings.workCalendar?.closeTime || '20:00',
      holidays: Array.isArray(settings.workCalendar?.holidays) ? settings.workCalendar.holidays : [],
      skipAttendanceOnHolidays: settings.workCalendar?.skipAttendanceOnHolidays !== false,
    },
    parentPortal: {
      enabled: settings.parentPortal?.enabled !== false,
      showFees: settings.parentPortal?.showFees !== false,
      showAttendance: settings.parentPortal?.showAttendance !== false,
      showAnnouncements: settings.parentPortal?.showAnnouncements !== false,
      allowReceiptDownload: settings.parentPortal?.allowReceiptDownload !== false,
    },
    rolePermissions: {
      catalog: PERMISSION_CATALOG,
      roles: ROLE_KEYS,
      matrix: mergeRolePermissions(settings.rolePermissions),
    },
    reminderRules: { ...DEFAULT_REMINDER_RULES, ...(settings.reminderRules || {}) },
    backup: { ...DEFAULT_BACKUP, ...(settings.backup || {}) },
    customDomain: { ...DEFAULT_CUSTOM_DOMAIN, ...(settings.customDomain || {}) },
    storage: { ...DEFAULT_STORAGE, ...(settings.storage || {}) },
    aiDigest: { ...DEFAULT_AI_DIGEST, ...(settings.aiDigest || {}) },
    receiptTemplate: { ...DEFAULT_RECEIPT_TEMPLATE, ...(settings.receiptTemplate || {}) },
    branches: normalizeBranches(settings.branches),
    memberPrefs: settings.memberPrefs?.[req.user.id] || {
      signature: '',
      channels: { email: true, whatsapp: true, sms: false, inApp: true },
      shortcutsSeen: false,
    },
    danger: {
      status: req.tenant.status,
      canTransfer: true,
      canDelete: true,
    },
  });
});

const getIntegrations = asyncHandler(async (req, res) => {
  const settings = req.tenant?.settings || {};
  const messaging = publicMessagingApis(settings);
  const clientIntegrations = await require('../integrations/tenantIntegrations').listTenantIntegrations(
    req.tenantId
  );
  const smtp = clientIntegrations.find((row) => row.type === 'email');
  const gemini = clientIntegrations.find((row) => row.type === 'ai');

  res.json({
    messagingApis: messaging,
    clientIntegrations,
    integrations: [
      {
        id: 'client_email',
        name: 'Client SMTP',
        category: 'messaging',
        status: smtp?.hasSecret ? 'connected' : emailEnabled() ? 'connected' : 'not_configured',
        hint: smtp?.hasSecret
          ? `Client SMTP ${smtp.configMeta?.host || ''}`.trim()
          : emailEnabled()
            ? `Platform SMTP ${process.env.SMTP_HOST}`
            : 'UrbanCode platform will configure SMTP for this centre',
      },
      {
        id: 'client_gemini',
        name: 'Client Gemini',
        category: 'ai',
        status: gemini?.hasSecret ? 'connected' : aiEnabled() ? 'connected' : 'not_configured',
        hint: gemini?.hasSecret
          ? 'Client Gemini key saved'
          : aiEnabled()
            ? 'Using platform Gemini key'
            : 'UrbanCode platform will configure Gemini for this centre',
      },
      {
        id: 'email',
        name: 'Email (SMTP)',
        category: 'messaging',
        status: emailEnabled() ? 'connected' : 'not_configured',
        hint: emailEnabled()
          ? `SMTP host ${process.env.SMTP_HOST}`
          : 'Set EMAIL_ENABLED + SMTP_* in server env',
      },
      {
        id: 'whatsapp',
        name: 'WhatsApp (Meta)',
        category: 'messaging',
        status: isWhatsAppEnabled(settings) ? 'connected' : 'not_configured',
        hint: messaging.whatsapp.connected
          ? `Connected via ${messaging.whatsapp.source}`
          : 'UrbanCode platform will configure WhatsApp for this centre',
      },
      {
        id: 'sms',
        name: 'SMS',
        category: 'messaging',
        status: isSmsEnabled(settings) ? 'connected' : 'not_configured',
        hint: messaging.sms.connected
          ? `Connected via ${messaging.sms.source} (${messaging.sms.provider})`
          : 'UrbanCode platform will configure SMS for this centre',
      },
      {
        id: 'razorpay',
        name: 'Razorpay',
        category: 'payments',
        status: razorpayConfigured() ? 'connected' : 'not_configured',
        hint: 'Online fee collection checkout',
      },
      {
        id: 'cashfree',
        name: 'Cashfree',
        category: 'payments',
        status: cashfreeConfigured() ? 'connected' : 'not_configured',
        hint: 'Alternate payment gateway',
      },
      {
        id: 'gemini',
        name: 'AI (Gemini)',
        category: 'ai',
        status: aiEnabled() ? 'connected' : 'not_configured',
        hint: 'Student progress analysis',
      },
      {
        id: 'google_auth',
        name: 'Google sign-in',
        category: 'auth',
        status: googleAuthConfigured() ? 'connected' : 'not_configured',
        hint: 'GOOGLE_CLIENT_ID for staff login',
      },
    ],
  });
});

const updateMessagingApis = asyncHandler(async (_req, res) => {
  res.status(403);
  throw new Error('Integrations are configured by the platform');
});

const listEmailTemplates = asyncHandler(async (req, res) => {
  const overrides = req.tenant?.settings?.emailTemplates || {};
  const q = String(req.query.q || '').trim().toLowerCase();
  let templates = mergeEmailTemplates(overrides);
  if (q) {
    templates = templates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }
  res.json({ templates });
});

const getEmailTemplateByCode = asyncHandler(async (req, res) => {
  const base = getEmailTemplate(req.params.code);
  if (!base) {
    res.status(404);
    throw new Error('Template not found');
  }
  const o = req.tenant?.settings?.emailTemplates?.[base.code] || {};
  res.json({
    template: {
      ...base,
      subject: o.subject != null ? o.subject : base.defaultSubject,
      body: o.body != null ? o.body : base.defaultBody,
      status: o.status === 'inactive' ? 'inactive' : 'active',
      customized: Boolean(o.subject || o.body || o.status),
    },
  });
});

const updateEmailTemplate = asyncHandler(async (req, res) => {
  const base = getEmailTemplate(req.params.code);
  if (!base) {
    res.status(404);
    throw new Error('Template not found');
  }
  const subject = req.body.subject != null ? String(req.body.subject) : undefined;
  const body = req.body.body != null ? String(req.body.body) : undefined;
  const status = req.body.status === 'inactive' ? 'inactive' : 'active';

  const { settings } = await readTenantSettings(prisma, req.tenant.id);
  const emailTemplates = { ...(settings.emailTemplates || {}) };
  emailTemplates[base.code] = {
    ...(emailTemplates[base.code] || {}),
    ...(subject !== undefined ? { subject } : {}),
    ...(body !== undefined ? { body } : {}),
    status,
  };
  settings.emailTemplates = emailTemplates;

  const tenant = await writeTenantSettings(prisma, req.tenant.id, settings);

  await writeAudit({
    tenantId: req.tenant.id,
    userId: req.user.id,
    action: 'email_template.update',
    entityType: 'EmailTemplate',
    entityId: base.code,
  });

  const o = tenant.settings?.emailTemplates?.[base.code] || {};
  res.json({
    template: {
      ...base,
      subject: o.subject != null ? o.subject : base.defaultSubject,
      body: o.body != null ? o.body : base.defaultBody,
      status: o.status === 'inactive' ? 'inactive' : 'active',
      customized: true,
    },
  });
});

const updateSystemSettings = asyncHandler(async (req, res) => {
  const brandingIn = req.body.branding && typeof req.body.branding === 'object' ? req.body.branding : null;
  const settingsIn = req.body.settings && typeof req.body.settings === 'object' ? req.body.settings : null;
  const name = req.body.name != null ? String(req.body.name).trim() : undefined;
  const businessCategory = req.body.businessCategory != null ? String(req.body.businessCategory).trim() : undefined;

  const data = {};
  if (name) data.name = name;
  if (businessCategory) data.businessCategory = businessCategory;

  if (brandingIn) {
    const allowedBrand = [
      'productName',
      'companyName',
      'legalName',
      'supportEmail',
      'supportPhone',
      'websiteUrl',
      'logoUrl',
      'faviconUrl',
      'addressLine1',
      'addressLine2',
      'city',
      'region',
      'postalCode',
      'country',
      'tagline',
      'gstin',
      'receiptFooter',
    ];
    const next = { ...(req.tenant.branding || {}) };
    for (const key of allowedBrand) {
      if (brandingIn[key] !== undefined) next[key] = String(brandingIn[key] ?? '').trim();
    }
    data.branding = next;
  }

  let nextSettings = null;
  if (settingsIn) {
    const { settings: next } = await readTenantSettings(prisma, req.tenant.id);

    if (settingsIn.timeZone != null) next.timeZone = String(settingsIn.timeZone);
    if (settingsIn.language != null) next.language = String(settingsIn.language);
    if (settingsIn.currencyLocale != null) next.currencyLocale = String(settingsIn.currencyLocale);
    if (settingsIn.currency != null) next.currency = String(settingsIn.currency);
    if (settingsIn.dateFormat != null) next.dateFormat = String(settingsIn.dateFormat);

    if (settingsIn.featureFlags && typeof settingsIn.featureFlags === 'object') {
      const flags = { ...(next.featureFlags || {}) };
      for (const f of DEFAULT_FEATURE_FLAGS) {
        if (settingsIn.featureFlags[f.key] !== undefined) {
          flags[f.key] = Boolean(settingsIn.featureFlags[f.key]);
        }
      }
      next.featureFlags = flags;
    }

    if (settingsIn.notifications && typeof settingsIn.notifications === 'object') {
      const notes = Array.isArray(next.notifications) ? {} : { ...(next.notifications || {}) };
      // Older versions kept the notification list under this key.
      if (Array.isArray(next.notifications)) next.notificationFeed = next.notificationFeed || next.notifications;
      for (const n of DEFAULT_NOTIFICATIONS) {
        if (settingsIn.notifications[n.key] !== undefined) {
          notes[n.key] = Boolean(settingsIn.notifications[n.key]);
        }
      }
      next.notifications = notes;
    }

    if (settingsIn.workCalendar && typeof settingsIn.workCalendar === 'object') {
      const wc = settingsIn.workCalendar;
      const holidays = Array.isArray(wc.holidays)
        ? wc.holidays
            .map((h) => ({
              name: String(h.name || '').trim(),
              date: String(h.date || '').trim(),
              endDate: h.endDate ? String(h.endDate).trim() : '',
              type: String(h.type || 'Centre holiday'),
            }))
            .filter((h) => h.name && h.date)
            .slice(0, 100)
        : next.workCalendar?.holidays || [];

      let workingDays = Array.isArray(wc.workingDays)
        ? wc.workingDays.map(Number).filter((d) => d >= 0 && d <= 6)
        : next.workCalendar?.workingDays || [1, 2, 3, 4, 5, 6];

      next.workCalendar = {
        weekStartsOn: wc.weekStartsOn != null ? Number(wc.weekStartsOn) : next.workCalendar?.weekStartsOn ?? 1,
        workingDays,
        openTime: wc.openTime != null ? String(wc.openTime) : next.workCalendar?.openTime || '09:00',
        closeTime: wc.closeTime != null ? String(wc.closeTime) : next.workCalendar?.closeTime || '20:00',
        holidays,
        skipAttendanceOnHolidays:
          wc.skipAttendanceOnHolidays !== undefined
            ? Boolean(wc.skipAttendanceOnHolidays)
            : next.workCalendar?.skipAttendanceOnHolidays !== false,
      };
    }

    if (settingsIn.parentPortal && typeof settingsIn.parentPortal === 'object') {
      const pp = settingsIn.parentPortal;
      next.parentPortal = {
        enabled: pp.enabled !== undefined ? Boolean(pp.enabled) : next.parentPortal?.enabled !== false,
        showFees: pp.showFees !== undefined ? Boolean(pp.showFees) : next.parentPortal?.showFees !== false,
        showAttendance:
          pp.showAttendance !== undefined ? Boolean(pp.showAttendance) : next.parentPortal?.showAttendance !== false,
        showAnnouncements:
          pp.showAnnouncements !== undefined
            ? Boolean(pp.showAnnouncements)
            : next.parentPortal?.showAnnouncements !== false,
        allowReceiptDownload:
          pp.allowReceiptDownload !== undefined
            ? Boolean(pp.allowReceiptDownload)
            : next.parentPortal?.allowReceiptDownload !== false,
      };
    }

    if (settingsIn.api && typeof settingsIn.api === 'object') {
      next.api = {
        webhookUrl:
          settingsIn.api.webhookUrl != null
            ? String(settingsIn.api.webhookUrl).trim()
            : next.api?.webhookUrl || '',
        webhooksEnabled:
          settingsIn.api.webhooksEnabled !== undefined
            ? Boolean(settingsIn.api.webhooksEnabled)
            : next.api?.webhooksEnabled === true,
      };
    }

    if (settingsIn.rolePermissions && typeof settingsIn.rolePermissions === 'object') {
      const matrix = mergeRolePermissions(settingsIn.rolePermissions);
      if (req.memberRole !== 'owner') {
        // An admin manages staff and instructor permissions, not their own.
        const current = mergeRolePermissions(next.rolePermissions);
        matrix.owner = current.owner;
        matrix.admin = current.admin;
      }
      next.rolePermissions = matrix;
    }

    if (settingsIn.reminderRules && typeof settingsIn.reminderRules === 'object') {
      const rr = settingsIn.reminderRules;
      const days = Array.isArray(rr.days)
        ? rr.days.map(Number).filter((d) => d >= 0 && d <= 30).slice(0, 10)
        : next.reminderRules?.days || DEFAULT_REMINDER_RULES.days;
      next.reminderRules = {
        enabled: rr.enabled !== undefined ? Boolean(rr.enabled) : next.reminderRules?.enabled !== false,
        days,
        channels: {
          email:
            rr.channels?.email !== undefined
              ? Boolean(rr.channels.email)
              : next.reminderRules?.channels?.email !== false,
          whatsapp:
            rr.channels?.whatsapp !== undefined
              ? Boolean(rr.channels.whatsapp)
              : next.reminderRules?.channels?.whatsapp !== false,
          sms:
            rr.channels?.sms !== undefined
              ? Boolean(rr.channels.sms)
              : next.reminderRules?.channels?.sms === true,
        },
        cooldownHours:
          rr.cooldownHours != null
            ? Math.min(168, Math.max(1, Number(rr.cooldownHours) || 24))
            : next.reminderRules?.cooldownHours || 24,
      };
    }

    if (settingsIn.backup && typeof settingsIn.backup === 'object') {
      const b = settingsIn.backup;
      next.backup = {
        ...DEFAULT_BACKUP,
        ...(next.backup || {}),
        enabled: b.enabled !== undefined ? Boolean(b.enabled) : next.backup?.enabled === true,
        schedule: ['daily', 'weekly', 'monthly'].includes(b.schedule) ? b.schedule : next.backup?.schedule || 'weekly',
        dayOfWeek: b.dayOfWeek != null ? Number(b.dayOfWeek) : next.backup?.dayOfWeek ?? 0,
        includeStudents: b.includeStudents !== undefined ? Boolean(b.includeStudents) : next.backup?.includeStudents !== false,
        includePayments: b.includePayments !== undefined ? Boolean(b.includePayments) : next.backup?.includePayments !== false,
        includeAttendance:
          b.includeAttendance !== undefined ? Boolean(b.includeAttendance) : next.backup?.includeAttendance !== false,
        includeModules: b.includeModules !== undefined ? Boolean(b.includeModules) : next.backup?.includeModules !== false,
      };
    }

    if (settingsIn.customDomain && typeof settingsIn.customDomain === 'object') {
      const d = settingsIn.customDomain;
      const domain = d.domain != null ? String(d.domain).trim().toLowerCase() : next.customDomain?.domain || '';
      next.customDomain = {
        domain,
        status: domain ? d.status || next.customDomain?.status || 'pending_dns' : 'not_configured',
        parentPortalPath:
          d.parentPortalPath != null
            ? String(d.parentPortalPath).trim() || '/parent'
            : next.customDomain?.parentPortalPath || '/parent',
      };
    }

    if (settingsIn.storage && typeof settingsIn.storage === 'object') {
      const s = settingsIn.storage;
      next.storage = {
        ...DEFAULT_STORAGE,
        ...(next.storage || {}),
        provider: s.provider != null ? String(s.provider) : next.storage?.provider || 'url',
        maxUploadMb:
          s.maxUploadMb != null ? Math.min(50, Math.max(1, Number(s.maxUploadMb) || 5)) : next.storage?.maxUploadMb || 5,
        allowLogoUpload:
          s.allowLogoUpload !== undefined ? Boolean(s.allowLogoUpload) : next.storage?.allowLogoUpload !== false,
        allowMaterialUpload:
          s.allowMaterialUpload !== undefined
            ? Boolean(s.allowMaterialUpload)
            : next.storage?.allowMaterialUpload !== false,
        notes: s.notes != null ? String(s.notes).slice(0, 500) : next.storage?.notes || '',
      };
    }

    if (settingsIn.aiDigest && typeof settingsIn.aiDigest === 'object') {
      const a = settingsIn.aiDigest;
      next.aiDigest = {
        ...DEFAULT_AI_DIGEST,
        ...(next.aiDigest || {}),
        enabled: a.enabled !== undefined ? Boolean(a.enabled) : next.aiDigest?.enabled === true,
        weekday: a.weekday != null ? Number(a.weekday) : next.aiDigest?.weekday ?? 1,
        time: a.time != null ? String(a.time) : next.aiDigest?.time || '08:00',
        includeAtRisk:
          a.includeAtRisk !== undefined ? Boolean(a.includeAtRisk) : next.aiDigest?.includeAtRisk !== false,
        includeFees: a.includeFees !== undefined ? Boolean(a.includeFees) : next.aiDigest?.includeFees !== false,
        includeAttendance:
          a.includeAttendance !== undefined ? Boolean(a.includeAttendance) : next.aiDigest?.includeAttendance !== false,
        emailOwners: a.emailOwners !== undefined ? Boolean(a.emailOwners) : next.aiDigest?.emailOwners !== false,
      };
    }

    if (settingsIn.receiptTemplate && typeof settingsIn.receiptTemplate === 'object') {
      const r = settingsIn.receiptTemplate;
      next.receiptTemplate = {
        ...DEFAULT_RECEIPT_TEMPLATE,
        ...(next.receiptTemplate || {}),
        showLogo: r.showLogo !== undefined ? Boolean(r.showLogo) : next.receiptTemplate?.showLogo !== false,
        showGstin: r.showGstin !== undefined ? Boolean(r.showGstin) : next.receiptTemplate?.showGstin !== false,
        showAddress: r.showAddress !== undefined ? Boolean(r.showAddress) : next.receiptTemplate?.showAddress !== false,
        showFooter: r.showFooter !== undefined ? Boolean(r.showFooter) : next.receiptTemplate?.showFooter !== false,
        paperSize: r.paperSize === 'A5' ? 'A5' : 'A4',
        accentColor: r.accentColor != null ? String(r.accentColor).trim() : next.receiptTemplate?.accentColor || '',
        title: r.title != null ? String(r.title).trim() || 'Fee Receipt' : next.receiptTemplate?.title || 'Fee Receipt',
      };
    }

    if (settingsIn.branches !== undefined) {
      next.branches = normalizeBranches(settingsIn.branches);
      if (next.branches.length && !next.branches.some((b) => b.isPrimary)) {
        next.branches[0].isPrimary = true;
      }
    }

    if (settingsIn.memberPrefs && typeof settingsIn.memberPrefs === 'object') {
      const all = { ...(next.memberPrefs || {}) };
      const mine = {
        signature: String(settingsIn.memberPrefs.signature || '').slice(0, 500),
        channels: {
          email: settingsIn.memberPrefs.channels?.email !== false,
          whatsapp: settingsIn.memberPrefs.channels?.whatsapp !== false,
          sms: settingsIn.memberPrefs.channels?.sms === true,
          inApp: settingsIn.memberPrefs.channels?.inApp !== false,
        },
        shortcutsSeen: Boolean(settingsIn.memberPrefs.shortcutsSeen),
      };
      all[req.user.id] = mine;
      next.memberPrefs = all;
    }

    nextSettings = next;
  }

  const tenant = nextSettings
    ? await writeTenantSettings(prisma, req.tenant.id, nextSettings, data)
    : Object.keys(data).length
    ? await prisma.tenant.update({ where: { id: req.tenant.id }, data })
    : req.tenant;

  if (name) {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { instituteName: tenant.name },
    });
  }

  await writeAudit({
    tenantId: req.tenant.id,
    userId: req.user.id,
    action: 'system_settings.update',
    entityType: 'Tenant',
    entityId: tenant.id,
    meta: { keys: [...Object.keys(data), ...(nextSettings ? ['settings'] : [])] },
  });

  res.json({ tenant: publicTenant(tenant) });
});

const listTenantAudit = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const logs = await prisma.auditLog.findMany({
    where: { tenantId: req.tenant.id },
    orderBy: { createdAt: 'desc' },
    take: 150,
  });
  let mapped = logs.map((l) => ({
    id: l.id,
    _id: l.id,
    action: l.action,
    entityType: l.entityType,
    entityId: l.entityId,
    meta: l.meta,
    userId: l.userId,
    createdAt: l.createdAt,
  }));
  if (q) {
    mapped = mapped.filter(
      (l) =>
        String(l.action || '').toLowerCase().includes(q) ||
        String(l.entityType || '').toLowerCase().includes(q) ||
        String(l.entityId || '').toLowerCase().includes(q)
    );
  }
  res.json({ logs: mapped });
});

const listChannelTemplates = asyncHandler(async (req, res) => {
  const overrides = req.tenant?.settings?.channelTemplates || {};
  const channel = String(req.query.channel || '').trim().toLowerCase();
  const q = String(req.query.q || '').trim().toLowerCase();
  let templates = mergeChannelTemplates(overrides);
  if (channel) templates = templates.filter((t) => t.channel === channel);
  if (q) {
    templates = templates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }
  res.json({ templates });
});

const updateChannelTemplate = asyncHandler(async (req, res) => {
  const base = getChannelTemplate(req.params.code);
  if (!base) {
    res.status(404);
    throw new Error('Template not found');
  }
  const body = req.body.body != null ? String(req.body.body) : undefined;
  const status = req.body.status === 'inactive' ? 'inactive' : 'active';
  const { settings } = await readTenantSettings(prisma, req.tenant.id);
  const channelTemplates = { ...(settings.channelTemplates || {}) };
  channelTemplates[base.code] = {
    ...(channelTemplates[base.code] || {}),
    ...(body !== undefined ? { body } : {}),
    status,
  };
  settings.channelTemplates = channelTemplates;
  await writeTenantSettings(prisma, req.tenant.id, settings);
  await writeAudit({
    tenantId: req.tenant.id,
    userId: req.user.id,
    action: 'channel_template.update',
    entityType: 'ChannelTemplate',
    entityId: base.code,
  });
  const o = channelTemplates[base.code];
  res.json({
    template: {
      ...base,
      body: o.body != null ? o.body : base.defaultBody,
      status: o.status === 'inactive' ? 'inactive' : 'active',
      customized: true,
    },
  });
});

const runBackupNow = asyncHandler(async (req, res) => {
  const { settings } = await readTenantSettings(prisma, req.tenant.id);
  const backup = { ...DEFAULT_BACKUP, ...(settings.backup || {}), lastRunAt: new Date().toISOString() };
  settings.backup = backup;
  await writeTenantSettings(prisma, req.tenant.id, settings);

  const [students, payments, attendances] = await Promise.all([
    backup.includeStudents
      ? tenantPrisma.student.count({ where: { tenantId: req.tenant.id, deletedAt: null } })
      : Promise.resolve(0),
    backup.includePayments ? tenantPrisma.payment.count({ where: { tenantId: req.tenant.id } }) : Promise.resolve(0),
    backup.includeAttendance ? tenantPrisma.attendance.count({ where: { tenantId: req.tenant.id } }) : Promise.resolve(0),
  ]);

  await writeAudit({
    tenantId: req.tenant.id,
    userId: req.user.id,
    action: 'backup.run',
    entityType: 'Tenant',
    entityId: req.tenant.id,
    meta: { students, payments, attendances },
  });

  res.json({
    ok: true,
    backup,
    summary: { students, payments, attendances },
    message: 'Record count saved. This is not a copy of your data: download it from Reports / Privacy.',
  });
});

const previewAiDigest = asyncHandler(async (req, res) => {
  const tenantId = req.tenant.id;
  const [studentCount, overdueFees, absentToday] = await Promise.all([
    tenantPrisma.student.count({ where: { tenantId, deletedAt: null, status: 'active' } }),
    tenantPrisma.payment.count({ where: { tenantId, status: 'overdue' } }),
    tenantPrisma.attendance.count({
      where: {
        tenantId,
        status: 'absent',
        date: {
          gte: new Date(new Date().toISOString().slice(0, 10)),
        },
      },
    }),
  ]);

  const lines = [
    `Centre weekly snapshot for ${req.tenant.name}`,
    `• Active students: ${studentCount}`,
    `• Overdue fee records: ${overdueFees}`,
    `• Absences logged today: ${absentToday}`,
    aiEnabled()
      ? 'AI narrative: enable GEMINI and use per-student analysis for deeper insights.'
      : 'Turn on AI (Gemini) for richer risk narratives.',
  ];

  await writeAudit({
    tenantId,
    userId: req.user.id,
    action: 'ai_digest.preview',
    entityType: 'Tenant',
    entityId: tenantId,
  });

  res.json({ ok: true, digest: lines.join('\n'), stats: { studentCount, overdueFees, absentToday } });
});

const transferOwnership = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '')
    .trim()
    .toLowerCase();
  if (!email) {
    res.status(400);
    throw new Error('Target owner email is required');
  }
  if (req.memberRole !== 'owner' && !req.isSuperAdmin) {
    res.status(403);
    throw new Error('Only the owner can transfer ownership');
  }

  const targetUser = await prisma.user.findUnique({ where: { email } });
  if (!targetUser) {
    res.status(404);
    throw new Error('No user found with that email. Invite them first.');
  }

  const targetMembership = await prisma.membership.findFirst({
    where: { tenantId: req.tenant.id, userId: targetUser.id, status: 'active' },
  });
  if (!targetMembership) {
    res.status(400);
    throw new Error('That user must be an active member of this workspace first.');
  }

  await prisma.$transaction([
    prisma.membership.updateMany({
      where: { tenantId: req.tenant.id, role: 'owner' },
      data: { role: 'admin' },
    }),
    prisma.membership.update({
      where: { id: targetMembership.id },
      data: { role: 'owner' },
    }),
  ]);

  await writeAudit({
    tenantId: req.tenant.id,
    userId: req.user.id,
    action: 'tenant.transfer_ownership',
    entityType: 'Tenant',
    entityId: req.tenant.id,
    meta: { toUserId: targetUser.id, toEmail: email },
  });

  res.json({ ok: true, message: `Ownership transferred to ${email}` });
});

const requestWorkspaceDelete = asyncHandler(async (req, res) => {
  const confirm = String(req.body.confirmName || '').trim();
  if (confirm !== req.tenant.name) {
    res.status(400);
    throw new Error('Type the exact centre name to confirm deletion');
  }
  if (req.memberRole !== 'owner' && !req.isSuperAdmin) {
    res.status(403);
    throw new Error('Only the owner can delete this workspace');
  }

  const tenant = await prisma.tenant.update({
    where: { id: req.tenant.id },
    data: { status: 'pending_delete' },
  });

  await writeAudit({
    tenantId: req.tenant.id,
    userId: req.user.id,
    action: 'tenant.delete_requested',
    entityType: 'Tenant',
    entityId: req.tenant.id,
  });

  res.json({
    ok: true,
    tenant: publicTenant(tenant),
    message: 'Workspace marked for deletion. Contact support within 14 days to cancel.',
  });
});

module.exports = {
  getOverview,
  getIntegrations,
  updateMessagingApis,
  listEmailTemplates,
  getEmailTemplateByCode,
  updateEmailTemplate,
  updateSystemSettings,
  listTenantAudit,
  listChannelTemplates,
  updateChannelTemplate,
  runBackupNow,
  previewAiDigest,
  transferOwnership,
  requestWorkspaceDelete,
};
