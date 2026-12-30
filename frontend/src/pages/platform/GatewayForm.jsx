import { useEffect, useState } from 'react';
import StatusBadge from '../../components/StatusBadge';

const GATEWAYS = {
  razorpay: { name: 'Razorpay', keyId: 'Key ID (rzp_live_… or rzp_test_…)' },
  cashfree: { name: 'Cashfree', keyId: 'App ID' },
};

/** Payment gateway keys of one client. Saved secrets are never sent back, so blank means "keep". */
export default function GatewayForm({ provider, row, busy, onSave, onTest, onDisconnect }) {
  const { name, keyId: keyIdLabel } = GATEWAYS[provider];
  const connected = Boolean(row?.hasSecret);
  const savedKeyId = connected ? row.configMeta?.keyId || '' : '';
  const savedMode = row?.configMeta?.mode || 'sandbox';
  const [form, setForm] = useState({ keyId: savedKeyId, keySecret: '', webhookSecret: '', mode: savedMode });

  useEffect(() => {
    setForm({ keyId: savedKeyId, keySecret: '', webhookSecret: '', mode: savedMode });
  }, [savedKeyId, savedMode]);

  const keepsSecret = connected && form.keyId.trim() === savedKeyId;
  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <form
      className="space-y-3 rounded-xl border border-slate-200 p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const saved = await onSave({ provider, ...form });
        if (saved) setForm((prev) => ({ ...prev, keySecret: '', webhookSecret: '' }));
      }}
    >
      <p className="text-sm font-semibold text-slate-900">{name}</p>
      <p className="text-xs text-slate-500">
        <StatusBadge status={row?.status || 'not_configured'} />
      </p>
      <input
        required
        placeholder={keyIdLabel}
        aria-label={`${name} key ID`}
        autoComplete="off"
        value={form.keyId}
        onChange={set('keyId')}
        className="input w-full"
      />
      <input
        type="password"
        autoComplete="new-password"
        required={!keepsSecret}
        placeholder={keepsSecret ? 'Key secret (leave blank to keep)' : 'Key secret'}
        aria-label={`${name} key secret`}
        value={form.keySecret}
        onChange={set('keySecret')}
        className="input w-full"
      />
      <input
        type="password"
        autoComplete="new-password"
        placeholder={
          keepsSecret && row.configMeta?.hasWebhookSecret
            ? 'Webhook secret (leave blank to keep)'
            : 'Webhook secret (optional)'
        }
        aria-label={`${name} webhook secret`}
        value={form.webhookSecret}
        onChange={set('webhookSecret')}
        className="input w-full"
      />
      {provider === 'cashfree' ? (
        <select aria-label="Cashfree mode" value={form.mode} onChange={set('mode')} className="input w-full">
          <option value="sandbox">Test (sandbox)</option>
          <option value="production">Live (production)</option>
        </select>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary">
          Save {name}
        </button>
        {connected ? (
          <>
            <button type="button" disabled={busy} className="btn btn-secondary" onClick={() => onTest(provider, name)}>
              Test {name}
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn btn-soft-red"
              onClick={() => onDisconnect(provider, name)}
            >
              Disconnect {name}
            </button>
          </>
        ) : null}
      </div>
    </form>
  );
}
