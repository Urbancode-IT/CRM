import { useEffect, useState } from 'react';
import api from '../../services/api';

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value ?? '—'}</div>
    </div>
  );
}

export default function PlatformOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/platform/overview')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load overview'));
  }, []);

  if (error) return <p className="text-sm text-rose-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading overview...</p>;

  return (
    <div>
      <h1 className="text-xl font-semibold">Overview</h1>
      <p className="mt-1 text-sm text-slate-500">Live control-plane metrics from the master database.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total clients" value={data.totalClients} />
        <Stat label="Active clients" value={data.activeClients} />
        <Stat label="Trial clients" value={data.trialClients} />
        <Stat label="Expired / past due" value={data.expiredSubscriptions} />
        <Stat label="MRR" value={data.monthlyRecurringRevenue} />
        <Stat label="Enabled modules" value={data.enabledModules} />
        <Stat label="Failed integrations" value={data.failedIntegrations} />
        <Stat label="DB connection failures" value={data.databaseConnectionFailures} />
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold">Clients by plan</h2>
          <ul className="mt-2 text-sm text-slate-600">
            {Object.entries(data.byPlan || {}).map(([k, v]) => (
              <li key={k}>
                {k}: {v}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold">Subscriptions by status</h2>
          <ul className="mt-2 text-sm text-slate-600">
            {Object.entries(data.byStatus || {}).map(([k, v]) => (
              <li key={k}>
                {k}: {v}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
