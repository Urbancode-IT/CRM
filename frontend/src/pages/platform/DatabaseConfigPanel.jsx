import { useState } from 'react';
import api from '../../services/api';

export default function DatabaseConfigPanel({ tenantId, database, sharedRecordCounts, onChanged }) {
  const [connectionUrl, setConnectionUrl] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action, { clearUrl = false } = {}) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      if (clearUrl) setConnectionUrl('');
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Database action failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-semibold">Database Configuration</h2>
      <div className="grid gap-2 text-sm md:grid-cols-2">
        <div>Provider: {database?.provider || 'PostgreSQL'}</div>
        <div>Status: {database?.statusLabel || 'Not Configured'}</div>
        <div>Last tested: {database?.lastTestedAt ? new Date(database.lastTestedAt).toLocaleString() : '—'}</div>
        <div>Database name: {database?.databaseName || '—'}</div>
        <div>Schema version: {database?.schemaVersion || '—'}</div>
        <div>Migration status: {database?.migrationStatus || 'not_initialized'}</div>
        <div className="md:col-span-2">Last error: {database?.lastError || '—'}</div>
      </div>
      {sharedRecordCounts ? (
        <p className="text-xs text-slate-500">
          Shared records kept in place: students {sharedRecordCounts.students}, parents {sharedRecordCounts.parents},
          payments {sharedRecordCounts.payments}, attendance {sharedRecordCounts.attendance}, tasks {sharedRecordCounts.tasks}.
        </p>
      ) : null}
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      <input
        type="password"
        autoComplete="off"
        placeholder="postgresql://user:password@host:5432/database"
        value={connectionUrl}
        onChange={(e) => setConnectionUrl(e.target.value)}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !connectionUrl}
          className="rounded-lg border px-3 py-2 text-sm"
          onClick={() =>
            run(async () => {
              const res = await api.post(`/platform/clients/${tenantId}/database/test`, { connectionUrl });
              setMessage(`Connection succeeded. Database ${res.data.databaseName || ''}.`);
            })
          }
        >
          Test Connection
        </button>
        <button
          type="button"
          disabled={busy || !connectionUrl}
          className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"
          onClick={() =>
            run(async () => {
              await api.put(`/platform/clients/${tenantId}/database`, { connectionUrl });
              setMessage('Connection URL saved encrypted. The original URL is not shown again.');
            }, { clearUrl: true })
          }
        >
          Save URL
        </button>
        <button
          type="button"
          disabled={busy}
          className="rounded-lg border px-3 py-2 text-sm"
          onClick={() =>
            run(async () => {
              await api.post(`/platform/clients/${tenantId}/database/initialize`);
              setMessage('Schema initialized. CRM traffic is unchanged.');
            })
          }
        >
          Initialize Database
        </button>
        <button
          type="button"
          disabled={busy}
          className="rounded-lg border px-3 py-2 text-sm"
          onClick={() =>
            run(async () => {
              const res = await api.post(`/platform/clients/${tenantId}/database/migrate`, { execute: false });
              setMessage(
                `Migration dry-run only. Shared students ${res.data.counts?.students ?? 0}, payments ${res.data.counts?.payments ?? 0}.`
              );
            })
          }
        >
          Migration dry-run
        </button>
        <button
          type="button"
          disabled={busy}
          className="rounded-lg border px-3 py-2 text-sm"
          onClick={() => {
            if (!window.confirm('Activate dedicated routing? Existing shared records will block this if present.')) return;
            return run(async () => {
              await api.post(`/platform/clients/${tenantId}/database/activate`, { confirmCutover: true });
              setMessage('Dedicated routing activated.');
            });
          }}
        >
          Activate routing
        </button>
      </div>
      <p className="text-xs text-slate-500">
        The connection URL is encrypted and never returned. Existing shared records are not migrated from this screen.
      </p>
    </div>
  );
}
