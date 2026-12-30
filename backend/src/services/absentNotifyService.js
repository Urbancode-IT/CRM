const messagingService = require('./messagingService');
const {
  loadTenantProfile,
  featureOn,
  notificationOn,
  channelBody,
  channelTemplateOn,
} = require('./tenantPrefs');

/**
 * Notify parent when a student is marked absent (WhatsApp preferred).
 * Safe to call repeatedly — failures are logged, never thrown to callers.
 */
async function notifyAbsent({ student, date, reason = '' }) {
  if (!student) return { sent: false, reason: 'no student' };
  const phone = student.parentPhone || student.phone;
  const email = typeof student.notificationEmail === 'function'
    ? student.notificationEmail()
    : student.email || student.parentEmail || null;

  if (!phone && !email) return { sent: false, reason: 'no contact' };

  const dayLabel = date
    ? new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'today';

  try {
    const tenant = await loadTenantProfile(student.tenantId);
    const settings = tenant?.settings || {};
    if (!featureOn(settings, 'absent_auto_notify')) return { sent: false, reason: 'turned off' };

    const custom = channelBody(settings, 'wa_absent', {
      parentName: student.parentName || 'Parent',
      studentName: student.name,
      date: dayLabel,
      centreName: tenant?.name || 'Centre',
    });
    const whatsapp =
      notificationOn(settings, 'absentWhatsApp') && channelTemplateOn(settings, 'wa_absent');
    const results = await messagingService.notifyParent({
      phone,
      email,
      tenantId: student.tenantId,
      tenantSettings: settings,
      subject: `Absent · ${student.name}`,
      message:
        custom ||
        `Hi, ${student.name} was marked absent on ${dayLabel}.${reason ? ` ${reason}` : ''} Please contact the class if this is unexpected.`,
      prefer: whatsapp ? 'whatsapp' : 'email',
    });
    return { sent: results.some((r) => r.sent), results };
  } catch (err) {
    console.error('[absentNotify] failed', err.message);
    return { sent: false, reason: err.message };
  }
}

async function notifyAbsentMany(items) {
  let sent = 0;
  for (const item of items) {
    const result = await notifyAbsent(item);
    if (result.sent) sent += 1;
  }
  return sent;
}

module.exports = { notifyAbsent, notifyAbsentMany };
