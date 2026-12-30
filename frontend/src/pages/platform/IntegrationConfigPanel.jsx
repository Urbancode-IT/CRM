import { useEffect, useState } from 'react';
import api from '../../services/api';

const emptySmtp = { host: '', port: 587, user: '', pass: '', fromName: 'Tusion', fromEmail: '' };

export default function IntegrationConfigPanel({ tenantId, onChanged }) {
  const [config, setConfig] = useState(null);
  const [wa, setWa] = useState({ enabled: false, token: '', phoneNumberId: '', businessAccountId: '' });
  const [sms, setSms] = useState({
    enabled: false,
    provider: 'twilio',
    accountSid: '',
    authToken: '',
    from: '',
    msg91AuthKey: '',
    msg91SenderId: '',
  });
  const [smtp, setSmtp] = useState(emptySmtp);
  const [apiKey, setApiKey] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await api.get(`/platform/clients/${tenantId}/integrations`);
    setConfig(res.data);
    const messaging = res.data.messagingApis || {};
    setWa({
      enabled: Boolean(messaging.whatsapp?.enabled),
      token: '',
      phoneNumberId: messaging.whatsapp?.phoneNumberId || '',
      businessAccountId: messaging.whatsapp?.businessAccountId || '',
    });
    setSms({
      enabled: Boolean(messaging.sms?.enabled),
      provider: messaging.sms?.provider || 'twilio',
      accountSid: messaging.sms?.accountSid || '',
      authToken: '',
      from: messaging.sms?.from || '',
      msg91AuthKey: '',
      msg91SenderId: messaging.sms?.msg91SenderId || '',
    });
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load integrations'));
  }, [tenantId]);

  async function run(action) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      await load();
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err.response?.data?.message || 'Integration action failed');
    } finally {
      setBusy(false);
    }
  }

  const smtpRow = (config?.integrations || []).find((row) => row.type === 'email');
  const geminiRow = (config?.integrations || []).find((row) => row.type === 'ai');

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div>
        <h2 className="text-sm font-semibold">Integrations</h2>
        <p className="mt-1 text-xs text-slate-500">
          Super Admin adds API keys here. The client can only see connection status.
        </p>
      </div>
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-medium">WhatsApp</p>
          <p className="text-xs text-slate-500">
            {config?.messagingApis?.whatsapp?.connected ? 'Connected' : 'Not connected'}
            {config?.messagingApis?.whatsapp?.tokenSet ? ' · token saved' : ''}
          </p>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={wa.enabled}
              onChange={(e) => setWa({ ...wa, enabled: e.target.checked })}
            />
            Enable WhatsApp
          </label>
          <input
            type="password"
            autoComplete="off"
            placeholder="WhatsApp token"
            value={wa.token}
            onChange={(e) => setWa({ ...wa, token: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            placeholder="Phone number ID"
            value={wa.phoneNumberId}
            onChange={(e) => setWa({ ...wa, phoneNumberId: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            placeholder="Business account ID"
            value={wa.businessAccountId}
            onChange={(e) => setWa({ ...wa, businessAccountId: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-2 rounded-xl border border-slate-200 p-3">
          <p className="text-sm font-medium">SMS</p>
          <p className="text-xs text-slate-500">
            {config?.messagingApis?.sms?.connected ? 'Connected' : 'Not connected'}
          </p>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={sms.enabled}
              onChange={(e) => setSms({ ...sms, enabled: e.target.checked })}
            />
            Enable SMS
          </label>
          <select
            value={sms.provider}
            onChange={(e) => setSms({ ...sms, provider: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="twilio">Twilio</option>
            <option value="msg91">MSG91</option>
          </select>
          {sms.provider === 'twilio' ? (
            <>
              <input
                placeholder="Twilio account SID"
                value={sms.accountSid}
                onChange={(e) => setSms({ ...sms, accountSid: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="password"
                autoComplete="off"
                placeholder="Twilio auth token"
                value={sms.authToken}
                onChange={(e) => setSms({ ...sms, authToken: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                placeholder="Twilio from"
                value={sms.from}
                onChange={(e) => setSms({ ...sms, from: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </>
          ) : (
            <>
              <input
                type="password"
                autoComplete="off"
                placeholder="MSG91 auth key"
                value={sms.msg91AuthKey}
                onChange={(e) => setSms({ ...sms, msg91AuthKey: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                placeholder="MSG91 sender ID"
                value={sms.msg91SenderId}
                onChange={(e) => setSms({ ...sms, msg91SenderId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"
        onClick={() =>
          run(async () => {
            await api.put(`/platform/clients/${tenantId}/integrations/messaging`, {
              messagingApis: {
                whatsapp: {
                  enabled: wa.enabled,
                  phoneNumberId: wa.phoneNumberId,
                  businessAccountId: wa.businessAccountId,
                  ...(wa.token.trim() ? { token: wa.token.trim() } : {}),
                },
                sms: {
                  enabled: sms.enabled,
                  provider: sms.provider,
                  accountSid: sms.accountSid,
                  from: sms.from,
                  msg91SenderId: sms.msg91SenderId,
                  ...(sms.authToken.trim() ? { authToken: sms.authToken.trim() } : {}),
                  ...(sms.msg91AuthKey.trim() ? { msg91AuthKey: sms.msg91AuthKey.trim() } : {}),
                },
              },
            });
            setMessage('WhatsApp and SMS settings saved. Secrets are not shown again.');
          })
        }
      >
        Save messaging APIs
      </button>

      <div className="grid gap-3 md:grid-cols-2">
        <form
          className="space-y-2 rounded-xl border border-slate-200 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            return run(async () => {
              await api.put(`/platform/clients/${tenantId}/integrations/smtp`, smtp);
              setSmtp({ ...smtp, pass: '' });
              setMessage('SMTP saved. Password is not shown again.');
            });
          }}
        >
          <p className="text-sm font-medium">SMTP</p>
          <p className="text-xs text-slate-500">Status: {smtpRow?.status || 'not_configured'}</p>
          {['host', 'user', 'pass', 'fromName', 'fromEmail'].map((key) => (
            <input
              key={key}
              type={key === 'pass' ? 'password' : 'text'}
              required={['host', 'user', 'pass'].includes(key)}
              placeholder={key}
              value={smtp[key]}
              onChange={(e) => setSmtp({ ...smtp, [key]: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          ))}
          <input
            type="number"
            placeholder="port"
            value={smtp.port}
            onChange={(e) => setSmtp({ ...smtp, port: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Save SMTP
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-lg border px-3 py-2 text-sm"
              onClick={() =>
                run(async () => {
                  await api.post(`/platform/clients/${tenantId}/integrations/smtp/test`);
                  setMessage('SMTP connection succeeded.');
                })
              }
            >
              Test SMTP
            </button>
          </div>
        </form>

        <form
          className="space-y-2 rounded-xl border border-slate-200 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            return run(async () => {
              await api.put(`/platform/clients/${tenantId}/integrations/gemini`, { apiKey });
              setApiKey('');
              setMessage('Gemini key saved.');
            });
          }}
        >
          <p className="text-sm font-medium">Gemini</p>
          <p className="text-xs text-slate-500">Status: {geminiRow?.status || 'not_configured'}</p>
          <input
            type="password"
            required
            placeholder="Gemini API key"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Save Gemini
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-lg border px-3 py-2 text-sm"
              onClick={() =>
                run(async () => {
                  await api.post(`/platform/clients/${tenantId}/integrations/gemini/test`);
                  setMessage('Gemini key validated.');
                })
              }
            >
              Test Gemini
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
