import { useEffect, useState } from 'react';
import api from '../../services/api';
import { formatMoney } from '../../utils/format';
import PlatformTable from './PlatformTable';

const COLUMN_MAP = {
  subscriptions: [
    { key: 'tenant.name', label: 'Client' },
    { key: 'plan.name', label: 'Plan' },
    { key: 'status', label: 'Status' },
    { key: 'billingCycle', label: 'Cycle' },
    { key: 'currentPeriodEnd', label: 'Period end' },
  ],
  usage: [
    { key: 'tenant.name', label: 'Client' },
    { key: 'metric', label: 'Metric' },
    { key: 'value', label: 'Value' },
    { key: 'period', label: 'Period' },
    { key: 'createdAt', label: 'When' },
  ],
  integrations: [
    { key: 'tenant.name', label: 'Client' },
    { key: 'type', label: 'Type' },
    { key: 'provider', label: 'Provider' },
    { key: 'status', label: 'Status' },
    { key: 'lastTestedAt', label: 'Last tested' },
    { key: 'lastError', label: 'Last error' },
  ],
  invoices: [
    { key: 'tenant.name', label: 'Client' },
    { key: 'amount', label: 'Amount', render: (row) => formatMoney(row.amount) },
    { key: 'status', label: 'Status' },
    { key: 'provider', label: 'Provider' },
    { key: 'createdAt', label: 'Created' },
  ],
  logs: [
    { key: 'action', label: 'Action' },
    { key: 'entityType', label: 'Entity' },
    { key: 'tenantId', label: 'Tenant' },
    { key: 'createdAt', label: 'When' },
  ],
};

const SUBTITLES = {
  integrations: 'To set one up, open the client. Clients can only view the status.',
  subscriptions: 'Plan, status and renewal date of every client.',
  usage: 'Metered use recorded for each client.',
  invoices: 'Subscription invoices of every client.',
  logs: 'Changes made by admins, newest first.',
};

export default function PlatformSimpleList({ title, endpoint, dataKey }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(endpoint)
      .then((res) => setRows(res.data[dataKey] || []))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, [endpoint, dataKey]);

  if (error) return <p className="alert alert-error">{error}</p>;
  if (loading) return <p className="text-sm text-slate-500">Loading...</p>;

  return (
    <div className="space-y-4">
      <PlatformTable
        title={title}
        subtitle={SUBTITLES[dataKey]}
        rows={rows}
        columns={COLUMN_MAP[dataKey] || [{ key: 'id', label: 'ID' }]}
        searchKeys={(COLUMN_MAP[dataKey] || []).map((col) => col.key)}
      />
    </div>
  );
}
