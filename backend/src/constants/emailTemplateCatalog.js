/**
 * Transactional email templates shown in System Settings.
 * Body/subject can be overridden per tenant via settings.emailTemplates[code].
 */

const EMAIL_TEMPLATE_CATALOG = [
  {
    code: 'password_reset_link',
    name: 'Password reset link',
    description: 'Staff password reset with secure link',
    category: 'auth',
    variables: ['name', 'resetUrl', 'centreName'],
    defaultSubject: 'Reset your {{centreName}} password',
    defaultBody:
      'Hi {{name}},\n\nClick the link below to reset your password:\n{{resetUrl}}\n\nIf you did not request this, ignore this email.\n\n— {{centreName}}',
  },
  {
    code: 'password_reset_otp_staff',
    name: 'Password reset OTP (staff)',
    description: 'One-time code for staff password reset',
    category: 'auth',
    variables: ['name', 'code', 'centreName'],
    defaultSubject: 'Your {{centreName}} reset code',
    defaultBody:
      'Hi {{name}},\n\nYour password reset code is {{code}}. It expires in 10 minutes.\n\n— {{centreName}}',
  },
  {
    code: 'password_reset_otp_student',
    name: 'Password reset OTP (student / parent)',
    description: 'One-time code for parent portal password reset',
    category: 'auth',
    variables: ['name', 'code', 'centreName'],
    defaultSubject: 'Your {{centreName}} parent portal reset code',
    defaultBody:
      'Hi {{name}},\n\nYour reset code is {{code}}. It expires in 10 minutes.\n\n— {{centreName}}',
  },
  {
    code: 'otp_login',
    name: 'Login OTP',
    description: 'One-time verification code for sign-in',
    category: 'auth',
    variables: ['code', 'purpose', 'centreName'],
    defaultSubject: 'Your {{centreName}} verification code',
    defaultBody:
      'Your one-time code for {{purpose}} is {{code}}. It expires in 10 minutes.\n\n— {{centreName}}',
  },
  {
    code: 'registration_approved',
    name: 'Registration approved',
    description: 'Sent when an enquiry / registration is accepted',
    category: 'crm',
    variables: ['contactName', 'studentName', 'centreName', 'batchName'],
    defaultSubject: 'Welcome to {{centreName}}',
    defaultBody:
      'Hi {{contactName}},\n\n{{studentName}} is confirmed{{batchName}}.\n\nWe look forward to seeing you.\n\n— {{centreName}}',
  },
  {
    code: 'registration_rejected',
    name: 'Registration rejected',
    description: 'Sent when an enquiry / registration is declined',
    category: 'crm',
    variables: ['contactName', 'centreName', 'reason'],
    defaultSubject: 'Update on your enquiry — {{centreName}}',
    defaultBody:
      'Hi {{contactName}},\n\nThanks for your interest. We are unable to confirm a seat at this time{{reason}}.\n\n— {{centreName}}',
  },
  {
    code: 'invite_member',
    name: 'Staff account welcome',
    description: 'Workspace invite for a new team member',
    category: 'team',
    variables: ['inviterName', 'workspaceName', 'role', 'acceptUrl'],
    defaultSubject: "You're invited to {{workspaceName}} on Tusion",
    defaultBody:
      'Hi,\n\n{{inviterName}} invited you to join {{workspaceName}} as {{role}}.\n\nAccept: {{acceptUrl}}\n\n— Tusion',
  },
  {
    code: 'payment_receipt',
    name: 'Payment receipt',
    description: 'Sent when a fee is marked paid',
    category: 'fees',
    variables: ['studentName', 'amount', 'month', 'year', 'paidDate', 'method', 'centreName'],
    defaultSubject: 'Payment received — {{month}} {{year}}',
    defaultBody:
      'Dear {{studentName}},\n\nWe confirm receipt of ₹{{amount}} for {{month}} {{year}} (paid {{paidDate}} via {{method}}).\n\nThank you.\n— {{centreName}}',
  },
  {
    code: 'payment_overdue',
    name: 'Overdue fee reminder',
    description: 'Daily reminder for overdue fees',
    category: 'fees',
    variables: ['studentName', 'amount', 'month', 'year', 'dueDate', 'centreName'],
    defaultSubject: 'Fee reminder — {{month}} {{year}} overdue',
    defaultBody:
      'Dear {{studentName}},\n\nFee for {{month}} {{year}} (₹{{amount}}) was due on {{dueDate}} and is now overdue.\n\nPlease arrange payment soon.\n— {{centreName}}',
  },
  {
    code: 'parent_magic_link',
    name: 'Parent portal access',
    description: 'Magic link / OTP for parent portal',
    category: 'parent',
    variables: ['studentName', 'loginUrl', 'code', 'centreName'],
    defaultSubject: 'Parent access for {{studentName}}',
    defaultBody:
      'Use this link to view fees and attendance for {{studentName}}:\n{{loginUrl}}\n\nOr enter code: {{code}}\n\n— {{centreName}}',
  },
  {
    code: 'workflow_notify',
    name: 'Workflow notification',
    description: 'Generic email from automation workflows',
    category: 'ops',
    variables: ['title', 'message', 'workspaceName'],
    defaultSubject: '{{title}}',
    defaultBody: '{{message}}\n\n— {{workspaceName}}',
  },
  {
    code: 'absent_alert',
    name: 'Absent alert',
    description: 'Notify parent when student is marked absent',
    category: 'attendance',
    variables: ['parentName', 'studentName', 'date', 'centreName'],
    defaultSubject: '{{studentName}} marked absent — {{date}}',
    defaultBody:
      'Hi {{parentName}},\n\n{{studentName}} was marked absent on {{date}}. Please confirm.\n\n— {{centreName}}',
  },
  {
    code: 'registration_received',
    name: 'Registration received',
    description: 'Ack when a public enquiry / form is submitted',
    category: 'crm',
    variables: ['contactName', 'centreName'],
    defaultSubject: 'We received your enquiry — {{centreName}}',
    defaultBody:
      'Hi {{contactName}},\n\nThanks for reaching out. Our team will contact you shortly.\n\n— {{centreName}}',
  },
];

const DEFAULT_FEATURE_FLAGS = [
  { key: 'parent_portal', label: 'Parent portal', description: 'OTP / magic-link parent access', defaultOn: true },
  { key: 'whatsapp_messaging', label: 'WhatsApp messaging', description: 'Send fee and attendance WhatsApp', defaultOn: true },
  { key: 'sms_messaging', label: 'SMS messaging', description: 'Send SMS via Twilio when configured', defaultOn: false },
  { key: 'ai_analysis', label: 'AI progress analysis', description: 'Gemini-powered student insights', defaultOn: true },
  { key: 'workflows', label: 'Workflows', description: 'Automation rules and triggers', defaultOn: true },
  { key: 'forms', label: 'Public forms', description: 'Enquiry and intake form links', defaultOn: true },
  { key: 'export', label: 'CSV export', description: 'Export students, payments, reports', defaultOn: true },
  { key: 'fee_reminders', label: 'Fee reminders', description: 'Daily overdue fee emails', defaultOn: true },
  { key: 'absent_auto_notify', label: 'Absent auto-notify', description: 'Notify parents on unmarked / absent', defaultOn: true },
  { key: 'recycle_bin', label: 'Recycle bin', description: 'Soft-delete and restore records', defaultOn: true },
  { key: 'instructor_scope', label: 'Instructor scoping', description: 'Limit instructors to their batches', defaultOn: true },
  { key: 'branding', label: 'Custom branding', description: 'Logo and brand colours in portal', defaultOn: true },
];

const DEFAULT_NOTIFICATIONS = [
  { key: 'feeReceiptEmail', label: 'Fee receipt email', description: 'Email parents when payment is marked paid', defaultOn: true },
  { key: 'feeOverdueEmail', label: 'Overdue fee email', description: 'Daily overdue reminders', defaultOn: true },
  { key: 'absentWhatsApp', label: 'Absent WhatsApp', description: 'WhatsApp when student is absent', defaultOn: true },
  { key: 'taskDigest', label: 'Task digest', description: 'Morning digest of due tasks', defaultOn: false },
  { key: 'workflowEmail', label: 'Workflow emails', description: 'Emails fired by automation', defaultOn: true },
  { key: 'loginAlerts', label: 'Login alerts', description: 'Email on new device / session', defaultOn: true },
  { key: 'teamInvites', label: 'Team invite emails', description: 'Send invite when adding members', defaultOn: true },
  { key: 'announcementPush', label: 'Announcement fan-out', description: 'Push announcements to parent channels', defaultOn: false },
];

function getEmailTemplate(code) {
  return EMAIL_TEMPLATE_CATALOG.find((t) => t.code === code) || null;
}

module.exports = {
  EMAIL_TEMPLATE_CATALOG,
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_NOTIFICATIONS,
  getEmailTemplate,
};
