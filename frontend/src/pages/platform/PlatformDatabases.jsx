import { useEffect, useState } from 'react';
import api from '../../services/api';
import PlatformTable from './PlatformTable';
import { confirmAction } from '../../components/confirmAction';

export default function PlatformDatabases() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    const res = await api.get('/platform/databases');
    setRows(res.data.databases || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load databases'));
  }, []);

  async function health() {
    setError('');
    try {
      const res = await api.post('/platform/databases/health');
      setMessage(`Health checks: ${(res.data.results || []).length}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Health check failed');
    }
  }

  async function disconnect(tenantId) {
    const ok = await confirmAction({
      title: 'Disconnect database',
      message:
        'Disconnect this client database? After dedicated routing is active, CRM returns 503 instead of using the shared database.',
      confirmLabel: 'Disconnect',
    });
    if (!ok) return;
    await api.post(`/platform/clients/${tenantId}/database/disconnect`);
    await load();
  }

  return (
    <div className="space-y-4">
      {error ? <p className="alert alert-error">{error}</p> : null}
      {message ? <p className="alert alert-success">{message}</p> : null}
      <PlatformTable
        title="Database connections"
        subtitle="Dedicated databases saved for clients, with their last health check."
        actions={
          <button type="button" onClick={health} className="btn btn-primary">
            Run health checks
          </button>
        }
        rows={rows}
        searchKeys={['tenant.name', 'host', 'databaseName', 'status']}
        columns={[
          { key: 'tenant.name', label: 'Client' },
          { key: 'host', label: 'Host' },
          { key: 'databaseName', label: 'Database' },
          { key: 'status', label: 'Status' },
          { key: 'lastSuccessAt', label: 'Last success' },
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <button type="button" className="link-danger" onClick={() => disconnect(row.tenantId)}>
                Disconnect
              </button>
            ),
          },
        ]}
      />
      <p className="text-xs text-slate-500">
        Passwords are never shown. Saving credentials does not move live CRM traffic. Cutover stays blocked
        while shared student or fee rows exist.
      </p>
    </div>
  );
}
