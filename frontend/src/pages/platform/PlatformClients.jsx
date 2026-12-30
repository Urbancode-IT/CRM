import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';

const emptyForm = {
  name: '',
  ownerName: '',
  ownerEmail: '',
  phone: '',
  address: '',
  businessType: 'tuition',
  planCode: 'trial',
};

export default function PlatformClients() {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [plans, setPlans] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  async function load() {
    const [c, p] = await Promise.all([
      api.get('/platform/clients', { params: { q, status: statusFilter } }),
      api.get('/platform/plans'),
    ]);
    setClients(c.data.clients || []);
    setPlans(p.data.plans || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load clients'));
  }, [q, statusFilter]);

  async function createClient(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await api.post('/platform/clients', form);
      setForm(emptyForm);
      setMessage('Client created and invitation sent.');
      await load();
      const id = res.data?.client?.id || res.data?.id;
      if (id) navigate(`/platform/clients/${id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create client');
    }
  }

  async function setStatus(id, status, e) {
    e?.stopPropagation();
    if (!window.confirm(`${status === 'suspended' ? 'Suspend' : 'Activate'} this client?`)) return;
    await api.patch(`/platform/clients/${id}/status`, { status });
    await load();
  }

  async function assignPlan(id, planCode, e) {
    e?.stopPropagation();
    await api.post(`/platform/clients/${id}/plan`, { planCode });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Clients</h1>
        <p className="mt-1 text-sm text-slate-500">
          Click a client to open full Super Admin setup: database, integrations, modules, and billing.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search clients"
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}

      <form onSubmit={createClient} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-3">
        {['name', 'ownerName', 'ownerEmail', 'phone', 'address'].map((key) => (
          <input
            key={key}
            required={['name', 'ownerName', 'ownerEmail'].includes(key)}
            placeholder={key}
            value={form[key]}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        ))}
        <select
          value={form.planCode}
          onChange={(e) => setForm({ ...form, planCode: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          {plans.map((plan) => (
            <option key={plan.id} value={plan.code}>
              {plan.name}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white">
          Add client
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2">Client</th>
              <th className="px-4 py-2">Plan</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Onboarding</th>
              <th className="px-4 py-2">Database</th>
              <th className="px-4 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client) => (
              <tr
                key={client.id}
                className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                onClick={() => navigate(`/platform/clients/${client.id}`)}
              >
                <td className="px-4 py-2">
                  <Link
                    to={`/platform/clients/${client.id}`}
                    className="font-medium text-slate-900 underline-offset-2 hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {client.name}
                  </Link>
                  <div className="text-xs text-slate-500">{client.owner?.email}</div>
                </td>
                <td className="px-4 py-2" onClick={(e) => e.stopPropagation()}>
                  <select
                    value={client.subscription?.plan?.code || ''}
                    onChange={(e) => assignPlan(client.id, e.target.value, e)}
                    className="rounded border border-slate-200 px-2 py-1 text-xs"
                  >
                    {plans.map((plan) => (
                      <option key={plan.id} value={plan.code}>
                        {plan.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2">{client.status}</td>
                <td className="px-4 py-2">{client.onboardingStatus || '—'}</td>
                <td className="px-4 py-2">{client.database?.statusLabel || 'Not Configured'}</td>
                <td className="px-4 py-2 space-x-2" onClick={(e) => e.stopPropagation()}>
                  <Link to={`/platform/clients/${client.id}`} className="text-xs underline">
                    Open full detail
                  </Link>
                  <button type="button" className="text-xs underline" onClick={(e) => setStatus(client.id, 'suspended', e)}>
                    Suspend
                  </button>
                  <button type="button" className="text-xs underline" onClick={(e) => setStatus(client.id, 'active', e)}>
                    Activate
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
