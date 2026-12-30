import { useEffect, useState } from 'react';
import api from '../../services/api';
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

  if (error) return <p className="text-sm text-rose-600">{error}</p>;
  if (!overview) return <p className="text-sm text-slate-500">Loading billing...</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Billing</h1>
      <div className="grid gap-3 md:grid-cols-3">
        <Stat label="MRR" value={overview.monthlyRecurringRevenue} />
        <Stat label="Paid invoices" value={overview.paidInvoiceCount} />
        <Stat label="Pending invoices" value={overview.pendingInvoiceCount} />
      </div>
      <PlatformTable
        title="Recent invoices"
        rows={invoices}
        searchKeys={['tenant.name', 'status', 'provider']}
        columns={[
          { key: 'tenant.name', label: 'Client' },
          { key: 'amount', label: 'Amount' },
          { key: 'status', label: 'Status' },
          { key: 'provider', label: 'Provider' },
        ]}
      />
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="text-[11px] uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value ?? '—'}</div>
    </div>
  );
}
