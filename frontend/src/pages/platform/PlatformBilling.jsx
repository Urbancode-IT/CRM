import { useEffect, useState } from 'react';
import api from '../../services/api';
import StatCard from '../../components/StatCard';
import { formatMoney } from '../../utils/format';
import PlatformTable from './PlatformTable';

export default function PlatformBilling() {
  const [overview, setOverview] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/platform/overview'), api.get('/platform/invoices')])
      .then(([ov, inv]) => {
        setOverview(ov.data);
        setInvoices(inv.data.invoices || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load billing'));
  }, []);

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!overview) return <p className="text-sm text-slate-500">Loading billing...</p>;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Billing</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Monthly recurring revenue" value={formatMoney(overview.monthlyRecurringRevenue || 0)} />
        <StatCard label="Paid invoices" value={overview.paidInvoiceCount} />
        <StatCard label="Pending invoices" value={overview.pendingInvoiceCount} />
      </div>
      <PlatformTable
        title="Recent invoices"
        rows={invoices}
        searchKeys={['tenant.name', 'status', 'provider']}
        columns={[
          { key: 'tenant.name', label: 'Client' },
          { key: 'amount', label: 'Amount', render: (row) => formatMoney(row.amount) },
          { key: 'status', label: 'Status' },
          { key: 'provider', label: 'Provider' },
        ]}
      />
    </div>
  );
}
