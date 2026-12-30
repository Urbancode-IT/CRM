/**
 * WhatsApp + SMS messaging.
 * Credentials: tenant settings (set by the Super Admin) first, then server env fallback.
 * WhatsApp: Meta Cloud API. SMS: Twilio (optional MSG91 auth key mode).
 */

const { maskDestination } = require('../utils/mask');
const { textToHtml } = require('../utils/escapeHtml');
const { encryptSecret, decryptSecret } = require('../secrets/secretStore');
const { loadTenantProfile, featureOn } = require('./tenantPrefs');

const ENCRYPTED = 'enc:v1:';
const FROM_ENV = '(from server env)';

function sealToken(value) {
  return `${ENCRYPTED}${encryptSecret(value)}`;
}

/** Tokens saved before encryption was added are plain text and still work. */
function openToken(value) {
  const stored = String(value || '');
  if (!stored.startsWith(ENCRYPTED)) return stored;
  try {
    return decryptSecret(stored.slice(ENCRYPTED.length));
  } catch (err) {
    console.error('[messaging] saved token cannot be read; save it again', err.message);
    return '';
  }
}

/** The business whose accounts are used: passed in, by id, or the one this request/job runs for. */
async function settingsFor({ tenantSettings, tenantId }) {
  if (tenantSettings) return tenantSettings;
  return (await loadTenantProfile(tenantId))?.settings || null;
}

function truthy(v) {
  if (v === true) return true;
  if (v === false || v == null) return false;
  return String(v).toLowerCase() === 'true' || String(v) === '1';
}

function pick(tenantVal, envVal) {
  const t = tenantVal != null ? String(tenantVal).trim() : '';
  if (t) return t;
  return envVal != null ? String(envVal).trim() : '';
}

function getWhatsAppConfig(tenantSettings) {
  const t = tenantSettings?.messagingApis?.whatsapp || {};
  const token = pick(openToken(t.token), process.env.WHATSAPP_TOKEN);
  const phoneNumberId = pick(t.phoneNumberId, process.env.WHATSAPP_PHONE_NUMBER_ID);
  const businessAccountId = pick(
    t.businessAccountId,
    process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || process.env.WHATSAPP_WABA_ID
  );
  const enabledFlag =
    t.enabled != null ? truthy(t.enabled) : truthy(process.env.WHATSAPP_ENABLED);
  const source = t.token || t.phoneNumberId ? 'tenant' : 'env';
  return {
    enabled: enabledFlag && Boolean(token && phoneNumberId),
    enabledFlag,
    token,
    phoneNumberId,
    businessAccountId,
    source,
    configured: Boolean(token && phoneNumberId),
  };
}

function getSmsConfig(tenantSettings) {
  const t = tenantSettings?.messagingApis?.sms || {};
  const provider = String(t.provider || 'twilio').toLowerCase();
  const accountSid = pick(t.accountSid, process.env.TWILIO_ACCOUNT_SID);
  const authToken = pick(openToken(t.authToken), process.env.TWILIO_AUTH_TOKEN);
  const from = pick(t.from, process.env.TWILIO_FROM);
  const msg91AuthKey = pick(openToken(t.msg91AuthKey), process.env.MSG91_AUTH_KEY);
  const msg91SenderId = pick(t.msg91SenderId, process.env.MSG91_SENDER_ID);
  const enabledFlag = t.enabled != null ? truthy(t.enabled) : truthy(process.env.SMS_ENABLED);

  let configured = false;
  if (provider === 'msg91') {
    configured = Boolean(msg91AuthKey && msg91SenderId);
  } else {
    configured = Boolean(accountSid && authToken && from);
  }

  const source =
    t.accountSid || t.authToken || t.from || t.msg91AuthKey ? 'tenant' : 'env';

  return {
    enabled: enabledFlag && configured,
    enabledFlag,
    provider: provider === 'msg91' ? 'msg91' : 'twilio',
    accountSid,
    authToken,
    from,
    msg91AuthKey,
    msg91SenderId,
    source,
    configured,
  };
}

function isWhatsAppEnabled(tenantSettings) {
  return getWhatsAppConfig(tenantSettings).enabled;
}

function isSmsEnabled(tenantSettings) {
  return getSmsConfig(tenantSettings).enabled;
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length > 10) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function secretHint(value) {
  const s = String(value || '');
  if (!s) return '';
  if (s.length <= 4) return '••••';
  return `••••${s.slice(-4)}`;
}

function publicMessagingApis(tenantSettings) {
  const wa = getWhatsAppConfig(tenantSettings);
  const sms = getSmsConfig(tenantSettings);
  const storedWa = tenantSettings?.messagingApis?.whatsapp || {};
  const storedSms = tenantSettings?.messagingApis?.sms || {};
  return {
    whatsapp: {
      enabled: wa.enabledFlag,
      connected: wa.enabled,
      source: wa.source,
      phoneNumberId: storedWa.phoneNumberId || (wa.phoneNumberId && wa.source === 'env' ? FROM_ENV : ''),
      businessAccountId: storedWa.businessAccountId || '',
      tokenSet: Boolean(storedWa.token) || (wa.source === 'env' && Boolean(process.env.WHATSAPP_TOKEN)),
      tokenHint: secretHint(openToken(storedWa.token) || (wa.source === 'env' ? process.env.WHATSAPP_TOKEN : '')),
    },
    sms: {
      enabled: sms.enabledFlag,
      connected: sms.enabled,
      source: sms.source,
      provider: sms.provider,
      accountSid: storedSms.accountSid || (sms.accountSid && sms.source === 'env' ? FROM_ENV : ''),
      from: storedSms.from || '',
      msg91SenderId: storedSms.msg91SenderId || '',
      authTokenSet: Boolean(storedSms.authToken) || (sms.source === 'env' && Boolean(process.env.TWILIO_AUTH_TOKEN)),
      authTokenHint: secretHint(openToken(storedSms.authToken) || (sms.source === 'env' ? process.env.TWILIO_AUTH_TOKEN : '')),
      msg91AuthKeySet: Boolean(storedSms.msg91AuthKey) || (sms.source === 'env' && Boolean(process.env.MSG91_AUTH_KEY)),
      msg91AuthKeyHint: secretHint(openToken(storedSms.msg91AuthKey) || (sms.source === 'env' ? process.env.MSG91_AUTH_KEY : '')),
    },
  };
}

/** The form shows FROM_ENV for a value that comes from the server; sending it back must not save it. */
function plainId(value) {
  const id = String(value || '').trim();
  return id === FROM_ENV ? '' : id;
}

/** What a business may see about its own messaging: status only, no ids or token hints. */
function messagingStatus(tenantSettings) {
  return {
    whatsapp: { connected: isWhatsAppEnabled(tenantSettings) },
    sms: { connected: isSmsEnabled(tenantSettings) },
  };
}

/**
 * Merge incoming messaging API fields into tenant settings.
 * Secret fields: non-empty string replaces; explicit clear* true clears; blank keeps previous.
 */
function mergeMessagingApis(existingSettings, incoming) {
  const prev = existingSettings?.messagingApis || {};
  const next = {
    whatsapp: { ...(prev.whatsapp || {}) },
    sms: { ...(prev.sms || {}) },
  };

  if (incoming?.whatsapp && typeof incoming.whatsapp === 'object') {
    const w = incoming.whatsapp;
    if (w.enabled !== undefined) next.whatsapp.enabled = truthy(w.enabled);
    if (w.phoneNumberId !== undefined) next.whatsapp.phoneNumberId = plainId(w.phoneNumberId);
    if (w.businessAccountId !== undefined) {
      next.whatsapp.businessAccountId = String(w.businessAccountId || '').trim();
    }
    if (w.clearToken) next.whatsapp.token = '';
    else if (w.token != null && String(w.token).trim()) next.whatsapp.token = sealToken(String(w.token).trim());
  }

  if (incoming?.sms && typeof incoming.sms === 'object') {
    const s = incoming.sms;
    if (s.enabled !== undefined) next.sms.enabled = truthy(s.enabled);
    if (s.provider !== undefined) {
      next.sms.provider = String(s.provider).toLowerCase() === 'msg91' ? 'msg91' : 'twilio';
    }
    if (s.accountSid !== undefined) next.sms.accountSid = plainId(s.accountSid);
    if (s.from !== undefined) next.sms.from = String(s.from || '').trim();
    if (s.msg91SenderId !== undefined) next.sms.msg91SenderId = String(s.msg91SenderId || '').trim();
    if (s.clearAuthToken) next.sms.authToken = '';
    else if (s.authToken != null && String(s.authToken).trim()) next.sms.authToken = sealToken(String(s.authToken).trim());
    if (s.clearMsg91AuthKey) next.sms.msg91AuthKey = '';
    else if (s.msg91AuthKey != null && String(s.msg91AuthKey).trim()) {
      next.sms.msg91AuthKey = sealToken(String(s.msg91AuthKey).trim());
    }
  }

  return next;
}

async function deliverWhatsApp({
  to,
  body,
  templateName,
  languageCode = 'en',
  templateParams = [],
  tenantSettings,
  tenantId,
}) {
  const phone = normalizePhone(to);
  if (!phone) return { sent: false, channel: 'whatsapp', reason: 'no phone' };

  const settings = await settingsFor({ tenantSettings, tenantId });
  const cfg = getWhatsAppConfig(settings);
  if (!cfg.enabled || !featureOn(settings, 'whatsapp_messaging')) {
    console.log(
      `[whatsapp:disabled] Would send to ${maskDestination(phone)} (${
        templateName ? `template:${templateName}` : `${String(body || '').length} chars`
      })`
    );
    return { sent: false, channel: 'whatsapp', reason: 'whatsapp disabled' };
  }

  let payload;
  if (templateName) {
    const components = [];
    if (Array.isArray(templateParams) && templateParams.length) {
      components.push({
        type: 'body',
        parameters: templateParams.map((text) => ({ type: 'text', text: String(text) })),
      });
    }
    payload = {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: {
        name: String(templateName),
        language: { code: String(languageCode || 'en') },
        ...(components.length ? { components } : {}),
      },
    };
  } else {
    payload = {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'text',
      text: { body: String(body).slice(0, 4000) },
    };
  }

  const res = await fetch(`https://graph.facebook.com/v19.0/${cfg.phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error('[whatsapp] send failed', text);
    return { sent: false, channel: 'whatsapp', reason: text };
  }
  return { sent: true, channel: 'whatsapp', mode: templateName ? 'template' : 'text', source: cfg.source };
}

/** Fetch approved message templates from Meta Cloud API. */
async function fetchWhatsAppMessageTemplates(tenantSettings) {
  const cfg = getWhatsAppConfig(tenantSettings);
  if (!cfg.enabled) {
    return { ok: false, reason: 'whatsapp disabled — ask the platform to connect it', templates: [] };
  }
  if (!cfg.businessAccountId) {
    return {
      ok: false,
      reason: 'The WhatsApp business account id is not set. Ask the platform to add it.',
      templates: [],
    };
  }
  const url = `https://graph.facebook.com/v19.0/${cfg.businessAccountId}/message_templates?limit=100`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${cfg.token}` },
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, reason: text, templates: [] };
  }
  const data = await res.json();
  const templates = (data.data || []).map((t) => ({
    name: t.name,
    language: t.language,
    status: t.status,
    category: t.category,
    id: t.id,
    components: t.components || [],
  }));
  return { ok: true, templates };
}

async function sendSmsTwilio(cfg, phone, body) {
  const auth = Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64');
  const params = new URLSearchParams({
    To: `+${phone}`,
    From: cfg.from,
    Body: String(body).slice(0, 1500),
  });

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${cfg.accountSid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error('[sms:twilio] send failed', text);
    return { sent: false, channel: 'sms', reason: text };
  }
  return { sent: true, channel: 'sms', provider: 'twilio', source: cfg.source };
}

async function sendSmsMsg91(cfg, phone, body) {
  // Classic sendhttp — widely used for plain transactional SMS in India
  const qs = new URLSearchParams({
    authkey: cfg.msg91AuthKey,
    mobiles: phone,
    message: String(body).slice(0, 1000),
    sender: cfg.msg91SenderId,
    route: '4',
    country: '91',
  });
  const plain = await fetch(`https://api.msg91.com/api/sendhttp.php?${qs.toString()}`);
  const text = await plain.text();
  if (!plain.ok || /error|invalid/i.test(text)) {
    console.error('[sms:msg91] send failed', text);
    return { sent: false, channel: 'sms', reason: text || `HTTP ${plain.status}` };
  }
  return { sent: true, channel: 'sms', provider: 'msg91', source: cfg.source, ref: text };
}

async function deliverSms({ to, body, tenantSettings, tenantId }) {
  const phone = normalizePhone(to);
  if (!phone) return { sent: false, channel: 'sms', reason: 'no phone' };

  const settings = await settingsFor({ tenantSettings, tenantId });
  const cfg = getSmsConfig(settings);
  if (!cfg.enabled || !featureOn(settings, 'sms_messaging')) {
    console.log(`[sms:disabled] Would send to ${maskDestination(phone)} (${String(body || '').length} chars)`);
    return { sent: false, channel: 'sms', reason: 'sms disabled' };
  }

  if (cfg.provider === 'msg91') {
    return sendSmsMsg91(cfg, phone, body);
  }
  return sendSmsTwilio(cfg, phone, body);
}

/** A provider that is down must not fail the fee, attendance or student change behind the message. */
function reportFailure(channel, send) {
  return async (message) => {
    try {
      return await send(message);
    } catch (err) {
      console.error(`[${channel}] send failed`, err.message);
      return { sent: false, channel, reason: 'send failed' };
    }
  };
}

const sendWhatsApp = reportFailure('whatsapp', deliverWhatsApp);
const sendSms = reportFailure('sms', deliverSms);

async function notifyParent({
  phone,
  email,
  subject,
  message,
  prefer = 'whatsapp',
  tenantSettings,
  tenantId,
}) {
  const settings = await settingsFor({ tenantSettings, tenantId });
  const target = { to: phone, tenantSettings: settings, tenantId };
  const results = [];
  if (prefer === 'whatsapp' || prefer === 'both') {
    results.push(await sendWhatsApp({ ...target, body: `${subject}\n\n${message}` }));
  }
  if (prefer === 'sms' || prefer === 'both') {
    results.push(await sendSms({ ...target, body: `${subject}: ${message}` }));
  }
  if (email) {
    const emailService = require('./emailService');
    results.push(
      await emailService.sendMail(email, { subject, html: `<p>${textToHtml(message)}</p>`, tenantId })
    );
  }
  return results;
}

module.exports = {
  isWhatsAppEnabled,
  isSmsEnabled,
  getWhatsAppConfig,
  getSmsConfig,
  publicMessagingApis,
  mergeMessagingApis,
  messagingStatus,
  sendWhatsApp,
  sendSms,
  notifyParent,
  normalizePhone,
  fetchWhatsAppMessageTemplates,
  secretHint,
};
