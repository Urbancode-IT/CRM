import { useEffect, useState } from 'react';
import api from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';
import StatusBadge from '../../components/StatusBadge';
import GatewayForm from './GatewayForm';

const emptySmtp = { host: '', port: 587, user: '', pass: '', fromName: 'Tusion', fromEmail: '' };

const SMTP_LABELS = {
  host: 'SMTP host',
  user: 'Username',
  pass: 'Password',
  fromName: 'From name',
  fromEmail: 'From email',
};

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
  const [payment, setPayment] = useState({ upiId: '', payeeName: '' });
  const [webhook, setWebhook] = useState({ webhookUrl: '', webhooksEnabled: false });
  const [domain, setDomain] = useState({ domain: '', status: 'pending_dns' });
  const [disconnecting, setDisconnecting] = useState(null);

  async function load() {
    const res = await api.get(`/platform/clients/${tenantId}/integrations`);
    setConfig(res.data);
    setPayment({
      upiId: res.data.feeCollection?.upiId || '',
      payeeName: res.data.feeCollection?.payeeName || '',
    });
    const mail = (res.data.integrations || []).find((row) => row.type === 'email' && row.hasSecret)?.configMeta;
    if (mail) {
      setSmtp({
        host: mail.host || '',
        port: mail.port || 587,
        user: mail.user || '',
        pass: '',
        fromName: mail.fromName || '',
        fromEmail: mail.fromEmail || '',
      });
    }
    const savedDomain = res.data.workspace?.customDomain || {};
    setDomain({
      domain: savedDomain.domain || '',
      status: savedDomain.domain ? savedDomain.status || 'pending_dns' : 'pending_dns',
    });
    setWebhook({
      webhookUrl: res.data.webhook?.webhookUrl || '',
      webhooksEnabled: res.data.webhook?.webhooksEnabled === true,
    });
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
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Integration action failed');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const canDisconnect = (row) => Boolean(row) && row.status !== 'disconnected';
  const smtpRow = (config?.integrations || []).find((row) => row.type === 'email');
  const geminiRow = (config?.integrations || []).find((row) => row.type === 'ai');

  return (
    <div className="card space-y-5 p-5">
      <div>
        <h3 className="section-title">API keys and channels</h3>
        <p className="mt-1 text-xs text-slate-500">
          Super Admin adds API keys here. The client can only see connection status.
        </p>
      </div>
      {error ? <p className="alert alert-error">{error}</p> : null}
      {message ? <p className="alert alert-success">{message}</p> : null}

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-900">WhatsApp</p>
          <p className="text-xs text-slate-500">
            <StatusBadge status={config?.messagingApis?.whatsapp?.connected ? 'connected' : 'not connected'} />
            {config?.messagingApis?.whatsapp?.tokenSet ? ' · token saved' : ''}
          </p>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={wa.enabled} onChange={(e) => setWa({ ...wa, enabled: e.target.checked })} />
            Enable WhatsApp
          </label>
          <input
            type="password"
            autoComplete="off"
            placeholder="WhatsApp token"
            value={wa.token}
            onChange={(e) => setWa({ ...wa, token: e.target.value })}
            className="input w-full"
          />
          <input
            placeholder="Phone number ID"
            value={wa.phoneNumberId}
            onChange={(e) => setWa({ ...wa, phoneNumberId: e.target.value })}
            className="input w-full"
          />
          <input
            placeholder="Business account ID"
            value={wa.businessAccountId}
            onChange={(e) => setWa({ ...wa, businessAccountId: e.target.value })}
            className="input w-full"
          />
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-semibold text-slate-900">SMS</p>
          <p className="text-xs text-slate-500">
            <StatusBadge status={config?.messagingApis?.sms?.connected ? 'connected' : 'not connected'} />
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
            className="input w-full"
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
                className="input w-full"
              />
              <input
                type="password"
                autoComplete="off"
                placeholder="Twilio auth token"
                value={sms.authToken}
                onChange={(e) => setSms({ ...sms, authToken: e.target.value })}
                className="input w-full"
              />
              <input
                placeholder="Twilio from"
                value={sms.from}
                onChange={(e) => setSms({ ...sms, from: e.target.value })}
                className="input w-full"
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
                className="input w-full"
              />
              <input
                placeholder="MSG91 sender ID"
                value={sms.msg91SenderId}
                onChange={(e) => setSms({ ...sms, msg91SenderId: e.target.value })}
                className="input w-full"
              />
            </>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        className="btn btn-primary"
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
          className="space-y-3 rounded-xl border border-slate-200 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            return run(async () => {
              await api.put(`/platform/clients/${tenantId}/integrations/smtp`, smtp);
              setMessage('SMTP saved. Password is not shown again.');
            });
          }}
        >
          <p className="text-sm font-semibold text-slate-900">SMTP</p>
          <p className="text-xs text-slate-500">
            <StatusBadge status={smtpRow?.status || 'not_configured'} />
          </p>
          {['host', 'user', 'pass', 'fromName', 'fromEmail'].map((key) => (
            <input
              key={key}
              type={key === 'pass' ? 'password' : 'text'}
              required={['host', 'user'].includes(key) || (key === 'pass' && !smtpRow?.hasSecret)}
              placeholder={key === 'pass' && smtpRow?.hasSecret ? 'Password (leave blank to keep)' : SMTP_LABELS[key]}
              aria-label={SMTP_LABELS[key]}
              value={smtp[key]}
              onChange={(e) => setSmtp({ ...smtp, [key]: e.target.value })}
              className="input w-full"
            />
          ))}
          <input
            type="number"
            placeholder="Port"
            aria-label="Port"
            value={smtp.port}
            onChange={(e) => setSmtp({ ...smtp, port: e.target.value })}
            className="input w-full"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="btn btn-primary">
              Save SMTP
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn btn-secondary"
              onClick={() =>
                run(async () => {
                  await api.post(`/platform/clients/${tenantId}/integrations/smtp/test`);
                  setMessage('SMTP connection succeeded.');
                })
              }
            >
              Test SMTP
            </button>
            {canDisconnect(smtpRow) ? (
              <button
                type="button"
                disabled={busy}
                className="btn btn-soft-red"
                onClick={() => setDisconnecting({ path: 'smtp', name: 'SMTP' })}
              >
                Disconnect SMTP
              </button>
            ) : null}
          </div>
        </form>

        <form
          className="space-y-3 rounded-xl border border-slate-200 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            return run(async () => {
              await api.put(`/platform/clients/${tenantId}/integrations/gemini`, { apiKey });
              setApiKey('');
              setMessage('Gemini key saved.');
            });
          }}
        >
          <p className="text-sm font-semibold text-slate-900">Gemini</p>
          <p className="text-xs text-slate-500">
            <StatusBadge status={geminiRow?.status || 'not_configured'} />
          </p>
          <input
            type="password"
            required
            placeholder="Gemini API key"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="input w-full"
          />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="btn btn-primary">
              Save Gemini
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn btn-secondary"
              onClick={() =>
                run(async () => {
                  await api.post(`/platform/clients/${tenantId}/integrations/gemini/test`);
                  setMessage('Gemini key validated.');
                })
              }
            >
              Test Gemini
            </button>
            {canDisconnect(geminiRow) ? (
              <button
                type="button"
                disabled={busy}
                className="btn btn-soft-red"
                onClick={() => setDisconnecting({ path: 'gemini', name: 'Gemini' })}
              >
                Disconnect Gemini
              </button>
            ) : null}
          </div>
        </form>

        {config?.feeCollection ? (
          <form
            className="space-y-3 rounded-xl border border-slate-200 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              return run(async () => {
                await api.put(`/platform/clients/${tenantId}/integrations/payment`, payment);
                setMessage('Fee payment account saved.');
              });
            }}
          >
            <p className="text-sm font-semibold text-slate-900">Fee payment (UPI)</p>
            <p className="text-xs text-slate-500">
              <StatusBadge status={config.feeCollection.upiId ? 'connected' : 'not_configured'} />
            </p>
            <p className="text-xs text-slate-500">Parents pay their fees to this UPI ID. Check it before saving.</p>
            <input
              placeholder="UPI ID, for example centre@oksbi"
              aria-label="UPI ID"
              value={payment.upiId}
              onChange={(e) => setPayment({ ...payment, upiId: e.target.value })}
              className="input w-full"
            />
            <input
              placeholder="Payee name"
              aria-label="Payee name"
              value={payment.payeeName}
              onChange={(e) => setPayment({ ...payment, payeeName: e.target.value })}
              className="input w-full"
            />
            <button type="submit" disabled={busy} className="btn btn-primary">
              Save payment account
            </button>
          </form>
        ) : null}

        {/* Sent only by API versions that can store these per client. */}
        {config?.workspace
          ? ['razorpay', 'cashfree'].map((provider) => (
              <GatewayForm
                key={provider}
                provider={provider}
                row={(config.integrations || []).find((r) => r.type === 'payment' && r.provider === provider)}
                busy={busy}
                onSave={(values) =>
                  run(async () => {
                    await api.put(`/platform/clients/${tenantId}/integrations/gateway`, values);
                    setMessage('Payment gateway saved. Secrets are not shown again.');
                  })
                }
                onTest={(id, name) =>
                  run(async () => {
                    await api.post(`/platform/clients/${tenantId}/integrations/gateway/test`, { provider: id });
                    setMessage(`${name} keys work.`);
                  })
                }
                onDisconnect={(id, name) => setDisconnecting({ path: 'gateway', name, body: { provider: id } })}
              />
            ))
          : null}

        {config?.workspace ? (
          <form
            className="space-y-3 rounded-xl border border-slate-200 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              return run(async () => {
                await api.put(`/platform/clients/${tenantId}/integrations/workspace`, { customDomain: domain });
                setMessage('Custom domain saved.');
              });
            }}
          >
            <p className="text-sm font-semibold text-slate-900">Custom domain</p>
            <p className="text-xs text-slate-500">
              <StatusBadge status={config.workspace.customDomain?.status || 'not_configured'} />
            </p>
            <input
              placeholder="fees.yourcentre.com"
              aria-label="Custom domain"
              value={domain.domain}
              onChange={(e) => setDomain({ ...domain, domain: e.target.value })}
              className="input w-full"
            />
            <select
              aria-label="Domain status"
              value={domain.status}
              disabled={!domain.domain.trim()}
              onChange={(e) => setDomain({ ...domain, status: e.target.value })}
              className="input w-full"
            >
              <option value="pending_dns">Waiting for DNS</option>
              <option value="active">Active</option>
            </select>
            <button type="submit" disabled={busy} className="btn btn-primary">
              Save domain
            </button>
          </form>
        ) : null}

        {config?.webhook ? (
          <form
            className="space-y-3 rounded-xl border border-slate-200 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              return run(async () => {
                await api.put(`/platform/clients/${tenantId}/integrations/webhook`, webhook);
                setMessage('Webhook saved.');
              });
            }}
          >
            <p className="text-sm font-semibold text-slate-900">Webhook</p>
            <p className="text-xs text-slate-500">
              <StatusBadge
                status={config.webhook.webhooksEnabled && config.webhook.webhookUrl ? 'enabled' : 'not_configured'}
              />
            </p>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={webhook.webhooksEnabled}
                onChange={(e) => setWebhook({ ...webhook, webhooksEnabled: e.target.checked })}
              />
              Enable webhook
            </label>
            <input
              type="url"
              placeholder="https://hooks.example.com/tusion"
              aria-label="Webhook URL"
              required={webhook.webhooksEnabled}
              value={webhook.webhookUrl}
              onChange={(e) => setWebhook({ ...webhook, webhookUrl: e.target.value })}
              className="input w-full"
            />
            <button type="submit" disabled={busy} className="btn btn-primary">
              Save webhook
            </button>
          </form>
        ) : null}
      </div>

      <ConfirmDialog
        open={Boolean(disconnecting)}
        title={`Disconnect ${disconnecting?.name || ''}?`}
        message={`The saved ${disconnecting?.name || ''} ${
          disconnecting?.path === 'smtp' ? 'password' : 'keys'
        } of this client will be deleted. ${
          disconnecting?.path === 'gateway'
            ? 'Online payments through it will stop.'
            : 'The platform default is used instead, if there is one.'
        } To connect again, enter the details again.`}
        confirmLabel="Disconnect"
        busy={busy}
        onClose={() => setDisconnecting(null)}
        onConfirm={async () => {
          await run(async () => {
            await api.post(`/platform/clients/${tenantId}/integrations/${disconnecting.path}/disconnect`, disconnecting.body);
            setMessage(`${disconnecting.name} disconnected.`);
          });
          setDisconnecting(null);
        }}
      />
    </div>
  );
}
