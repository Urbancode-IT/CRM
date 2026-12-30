import { useState } from 'react';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import { confirmAction } from '../../components/confirmAction';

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
    <div className="card space-y-4 p-5">
      <h3 className="section-title">Connection</h3>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Provider">{database?.provider || 'PostgreSQL'}</Detail>
        <Detail label="Status">
          <StatusBadge status={database?.statusLabel || 'Not Configured'} />
        </Detail>
        <Detail label="Last tested">
          {database?.lastTestedAt ? new Date(database.lastTestedAt).toLocaleString() : '—'}
        </Detail>
        <Detail label="Database name">{database?.databaseName || '—'}</Detail>
        <Detail label="Schema version">{database?.schemaVersion || '—'}</Detail>
        <Detail label="Migration status">
          <StatusBadge status={database?.migrationStatus || 'not_initialized'} />
        </Detail>
        {database?.lastError ? (
          <div className="sm:col-span-2 lg:col-span-3">
            <Detail label="Last error">
              <span className="text-red-600">{database.lastError}</span>
            </Detail>
          </div>
        ) : null}
      </dl>
      {sharedRecordCounts ? (
        <p className="text-xs text-slate-500">
          Shared records kept in place: students {sharedRecordCounts.students}, parents{' '}
          {sharedRecordCounts.parents}, payments {sharedRecordCounts.payments}, attendance{' '}
          {sharedRecordCounts.attendance}, tasks {sharedRecordCounts.tasks}.
        </p>
      ) : null}
      {error ? <p className="alert alert-error">{error}</p> : null}
      {message ? <p className="alert alert-success">{message}</p> : null}
      <label className="field-label">
        Connection URL
        <input
          type="password"
          autoComplete="off"
          placeholder="postgresql://user:password@host:5432/database"
          value={connectionUrl}
          onChange={(e) => setConnectionUrl(e.target.value)}
          className="input mt-1 w-full font-normal"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !connectionUrl}
          className="btn btn-secondary"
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
          className="btn btn-primary"
          onClick={() =>
            run(
              async () => {
                await api.put(`/platform/clients/${tenantId}/database`, { connectionUrl });
                setMessage('Connection URL saved encrypted. The original URL is not shown again.');
              },
              { clearUrl: true }
            )
          }
        >
          Save URL
        </button>
        <button
          type="button"
          disabled={busy}
          className="btn btn-secondary"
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
          className="btn btn-secondary"
          onClick={() =>
            run(async () => {
              const res = await api.post(`/platform/clients/${tenantId}/database/migrate`, {
                execute: false,
              });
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
          className="btn btn-secondary"
          onClick={async () => {
            const ok = await confirmAction({
              title: 'Activate dedicated routing',
              message: 'Existing shared records will block this if present.',
              confirmLabel: 'Activate',
            });
            if (!ok) return;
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
        The connection URL is encrypted and never returned. Existing shared records are not migrated from this
        screen.
      </p>
    </div>
  );
}

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-slate-900">{children}</dd>
    </div>
  );
}
