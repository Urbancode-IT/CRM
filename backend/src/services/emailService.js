const nodemailer = require('nodemailer');
const { getTransporter, isEmailEnabled } = require('../config/mailer');
const { getActiveTenantId, getTenantSmtpConfig } = require('../integrations/tenantIntegrations');
const { loadTenantProfile, fillVariables } = require('./tenantPrefs');
const { textToHtml } = require('../utils/escapeHtml');
const { maskDestination } = require('../utils/mask');
const {
  receiptEmail,
  overdueReminderEmail,
  inviteEmail,
  workflowNotifyEmail,
  otpEmail,
  parentMagicEmail,
} = require('../templates/emailTemplates');

async function sendMail(to, { subject, html, tenantId: forTenantId }) {
  if (!to) {
    console.log(`[email:skip] "${subject}" has no recipient address`);
    return { sent: false, reason: 'no recipient' };
  }

  let transporter = null;
  let from = `"${process.env.SMTP_FROM_NAME || 'Tusion'}" <${process.env.SMTP_USER || 'noreply@tusion.local'}>`;
  try {
    const tenantId = forTenantId || (await getActiveTenantId());
    const smtp = tenantId ? await getTenantSmtpConfig(tenantId) : null;
    if (smtp) {
      transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: Number(smtp.port) === 465,
        auth: { user: smtp.user, pass: smtp.pass },
      });
      from = `"${smtp.fromName}" <${smtp.fromEmail}>`;
    }
  } catch {
    transporter = null;
  }

  if (!transporter) {
    if (!isEmailEnabled()) {
      console.log(`[email:disabled] Would send "${subject}" to ${maskDestination(to)}`);
      return { sent: false, reason: 'email disabled' };
    }
    transporter = getTransporter();
  }

  try {
    await transporter.sendMail({ from, to, subject, html });
    return { sent: true };
  } catch (err) {
    // The action that triggered the mail is already saved, so a mail problem must not fail it.
    console.error(`[email] "${subject}" to ${maskDestination(to)} failed:`, err.message);
    return { sent: false, reason: 'email failed' };
  }
}

function templateVariables(payload, centreName) {
  const vars = { centreName, workspaceName: centreName, ...payload };
  if (payload.month && payload.year) {
    vars.month = new Date(payload.year, payload.month - 1, 1).toLocaleString('en-IN', { month: 'long' });
  }
  for (const key of ['paidDate', 'dueDate']) {
    if (payload[key]) vars[key] = new Date(payload[key]).toLocaleDateString('en-IN');
  }
  return vars;
}

/** Send with the wording saved in System settings → Email templates, else the built-in one. */
async function sendTemplate(code, to, payload, build, { canDisable = false, mustContain } = {}) {
  const tenant = await loadTenantProfile(payload.tenantId);
  const custom = tenant?.settings?.emailTemplates?.[code];
  if (canDisable && custom?.status === 'inactive') return { sent: false, reason: 'template inactive' };

  const mail = build(payload);
  const usable = !mustContain || String(custom?.body || '').includes(`{{${mustContain}}}`);
  const vars = templateVariables(payload, tenant?.name || 'Tusion');
  if (custom?.subject) mail.subject = fillVariables(custom.subject, vars);
  if (custom?.body && usable) mail.html = `<p>${textToHtml(fillVariables(custom.body, vars))}</p>`;
  return sendMail(to, { ...mail, tenantId: tenant?.id });
}

async function sendReceiptEmail(to, payload) {
  return sendTemplate('payment_receipt', to, payload, receiptEmail, { canDisable: true });
}

async function sendOverdueReminderEmail(to, payload) {
  return sendTemplate('payment_overdue', to, payload, overdueReminderEmail, { canDisable: true });
}

async function sendInviteEmail(to, payload) {
  return sendTemplate('invite_member', to, payload, inviteEmail, { mustContain: 'acceptUrl' });
}

async function sendWorkflowNotifyEmail(to, payload) {
  return sendTemplate('workflow_notify', to, payload, workflowNotifyEmail, { canDisable: true });
}

async function sendOtpEmail(to, payload) {
  return sendMail(to, otpEmail(payload));
}

async function sendParentMagicEmail(to, payload) {
  return sendTemplate('parent_magic_link', to, payload, parentMagicEmail, { mustContain: 'code' });
}

module.exports = {
  sendMail,
  sendReceiptEmail,
  sendOverdueReminderEmail,
  sendInviteEmail,
  sendWorkflowNotifyEmail,
  sendOtpEmail,
  sendParentMagicEmail,
};
