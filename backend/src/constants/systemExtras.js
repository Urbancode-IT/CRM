/**
 * Extra System Settings catalogs — roles, reminders, channel templates, branches, etc.
 */

const ROLE_KEYS = ['owner', 'admin', 'staff', 'instructor'];

const PERMISSION_CATALOG = [
  { key: 'students.manage', label: 'Manage students', description: 'Create / edit / delete students' },
  { key: 'fees.manage', label: 'Manage fees', description: 'Record and edit payments' },
  { key: 'fees.view', label: 'View fees', description: 'See fee history' },
  { key: 'attendance.mark', label: 'Mark attendance', description: 'Daily attendance' },
  { key: 'modules.manage', label: 'Manage modules', description: 'Install and configure modules' },
  { key: 'messages.send', label: 'Send messages', description: 'WhatsApp / SMS / email blasts' },
  { key: 'reports.export', label: 'Export reports', description: 'CSV and report downloads' },
  { key: 'workflows.manage', label: 'Manage workflows', description: 'Automation rules' },
  { key: 'team.manage', label: 'Manage team', description: 'Invite and change roles' },
  { key: 'billing.manage', label: 'Manage billing', description: 'Plan and invoices' },
  { key: 'system.manage', label: 'System settings', description: 'Brand, integrations, flags' },
  { key: 'parent.portal', label: 'Parent portal admin', description: 'Parent access controls' },
];

const DEFAULT_ROLE_PERMISSIONS = {
  owner: Object.fromEntries(PERMISSION_CATALOG.map((p) => [p.key, true])),
  admin: Object.fromEntries(
    PERMISSION_CATALOG.map((p) => [p.key, p.key !== 'billing.manage'])
  ),
  staff: {
    'students.manage': true,
    'fees.manage': true,
    'fees.view': true,
    'attendance.mark': true,
    'modules.manage': false,
    'messages.send': true,
    'reports.export': true,
    'workflows.manage': false,
    'team.manage': false,
    'billing.manage': false,
    'system.manage': false,
    'parent.portal': false,
  },
  instructor: {
    'students.manage': false,
    'fees.manage': false,
    'fees.view': false,
    'attendance.mark': true,
    'modules.manage': false,
    'messages.send': false,
    'reports.export': false,
    'workflows.manage': false,
    'team.manage': false,
    'billing.manage': false,
    'system.manage': false,
    'parent.portal': false,
  },
};

const CHANNEL_TEMPLATE_CATALOG = [
  {
    code: 'wa_fee_reminder',
    channel: 'whatsapp',
    name: 'Fee reminder (WhatsApp)',
    description: 'Overdue fee nudge on WhatsApp',
    variables: ['studentName', 'amount', 'dueDate', 'centreName'],
    defaultBody:
      'Hi, fee of ₹{{amount}} for {{studentName}} is due on {{dueDate}}. — {{centreName}}',
  },
  {
    code: 'wa_absent',
    channel: 'whatsapp',
    name: 'Absent alert (WhatsApp)',
    description: 'Notify parent on absence',
    variables: ['parentName', 'studentName', 'date', 'centreName'],
    defaultBody: 'Hi {{parentName}}, {{studentName}} was marked absent on {{date}}. — {{centreName}}',
  },
  {
    code: 'wa_announcement',
    channel: 'whatsapp',
    name: 'Announcement (WhatsApp)',
    description: 'Centre announcement blast',
    variables: ['title', 'message', 'centreName'],
    defaultBody: '{{title}}\n\n{{message}}\n\n— {{centreName}}',
  },
  {
    code: 'sms_fee_reminder',
    channel: 'sms',
    name: 'Fee reminder (SMS)',
    description: 'Short overdue fee SMS',
    variables: ['studentName', 'amount', 'centreName'],
    defaultBody: '{{centreName}}: ₹{{amount}} due for {{studentName}}. Pay soon.',
  },
  {
    code: 'sms_otp',
    channel: 'sms',
    name: 'OTP (SMS)',
    description: 'Login / parent OTP',
    variables: ['code', 'centreName'],
    defaultBody: '{{centreName}} code: {{code}}. Valid 10 min.',
  },
  {
    code: 'sms_absent',
    channel: 'sms',
    name: 'Absent alert (SMS)',
    description: 'Short absence SMS',
    variables: ['studentName', 'date', 'centreName'],
    defaultBody: '{{centreName}}: {{studentName}} absent on {{date}}.',
  },
];

const DEFAULT_REMINDER_RULES = {
  enabled: true,
  days: [1, 3, 7],
  channels: { email: true, whatsapp: true, sms: false },
  cooldownHours: 24,
};

const DEFAULT_BACKUP = {
  enabled: false,
  schedule: 'weekly',
  dayOfWeek: 0,
  includeStudents: true,
  includePayments: true,
  includeAttendance: true,
  includeModules: true,
  lastRunAt: null,
};

const DEFAULT_CUSTOM_DOMAIN = {
  domain: '',
  status: 'not_configured',
  parentPortalPath: '/parent',
};

const DEFAULT_STORAGE = {
  provider: 'url',
  maxUploadMb: 5,
  allowLogoUpload: true,
  allowMaterialUpload: true,
  notes: '',
};

const DEFAULT_AI_DIGEST = {
  enabled: false,
  weekday: 1,
  time: '08:00',
  includeAtRisk: true,
  includeFees: true,
  includeAttendance: true,
  emailOwners: true,
};

const DEFAULT_RECEIPT_TEMPLATE = {
  showLogo: true,
  showGstin: true,
  showAddress: true,
  showFooter: true,
  paperSize: 'A4',
  accentColor: '',
  title: 'Fee Receipt',
};

function mergeRolePermissions(stored = {}) {
  const out = {};
  for (const role of ROLE_KEYS) {
    out[role] = { ...(DEFAULT_ROLE_PERMISSIONS[role] || {}) };
    const patch = stored[role] || {};
    for (const p of PERMISSION_CATALOG) {
      if (patch[p.key] !== undefined) out[role][p.key] = Boolean(patch[p.key]);
    }
  }
  return out;
}

function mergeChannelTemplates(overrides = {}) {
  return CHANNEL_TEMPLATE_CATALOG.map((t) => {
    const o = overrides[t.code] || {};
    return {
      ...t,
      body: o.body != null ? o.body : t.defaultBody,
      status: o.status === 'inactive' ? 'inactive' : 'active',
      customized: Boolean(o.body || o.status || o.metaName),
      metaName: o.metaName || '',
      metaLanguage: o.metaLanguage || '',
      metaStatus: o.metaStatus || '',
      lastSyncedAt: o.lastSyncedAt || null,
    };
  });
}

function getChannelTemplate(code) {
  return CHANNEL_TEMPLATE_CATALOG.find((t) => t.code === code) || null;
}

function normalizeBranches(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((b, i) => ({
      id: String(b.id || `branch_${i + 1}`),
      name: String(b.name || '').trim(),
      code: String(b.code || '').trim(),
      address: String(b.address || '').trim(),
      phone: String(b.phone || '').trim(),
      isPrimary: Boolean(b.isPrimary),
      status: b.status === 'inactive' ? 'inactive' : 'active',
    }))
    .filter((b) => b.name)
    .slice(0, 50);
}

module.exports = {
  ROLE_KEYS,
  PERMISSION_CATALOG,
  DEFAULT_ROLE_PERMISSIONS,
  CHANNEL_TEMPLATE_CATALOG,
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
};
