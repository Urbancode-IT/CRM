import { useEffect, useState } from 'react';
import api from '../../services/api';
import StatCard from '../../components/StatCard';
import { formatMoney } from '../../utils/format';

function Breakdown({ title, data }) {
  const rows = Object.entries(data || {});
  const total = rows.reduce((sum, [, v]) => sum + Number(v || 0), 0);
  return (
    <section className="card p-5">
      <h2 className="section-title">{title}</h2>
      {rows.length ? (
        <ul className="mt-4 space-y-3 text-sm">
          {rows.map(([k, v]) => (
            <li key={k}>
              <div className="flex items-center justify-between">
                <span className="capitalize text-slate-600">{k.replace(/_/g, ' ')}</span>
                <span className="font-semibold text-slate-900">{v}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-600"
                  style={{ width: `${total ? (v / total) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-500">No data yet.</p>
      )}
    </section>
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

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading overview...</p>;

  return (
    <div>
      <h1 className="page-title">Overview</h1>
      <p className="page-subtitle">Live control-plane metrics from the master database.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total clients" value={data.totalClients} />
        <StatCard label="Active clients" value={data.activeClients} />
        <StatCard label="Trial clients" value={data.trialClients} />
        <StatCard
          label="Expired / past due"
          value={data.expiredSubscriptions}
          status={data.expiredSubscriptions > 0 ? 'warning' : 'neutral'}
        />
        <StatCard label="Monthly recurring revenue" value={formatMoney(data.monthlyRecurringRevenue || 0)} />
        <StatCard label="Enabled modules" value={data.enabledModules} />
        <StatCard
          label="Failed integrations"
          value={data.failedIntegrations}
          status={data.failedIntegrations > 0 ? 'critical' : 'neutral'}
        />
        <StatCard
          label="DB connection failures"
          value={data.databaseConnectionFailures}
          status={data.databaseConnectionFailures > 0 ? 'critical' : 'neutral'}
        />
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Breakdown title="Clients by plan" data={data.byPlan} />
        <Breakdown title="Subscriptions by status" data={data.byStatus} />
      </div>
    </div>
  );
}
