import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';

const CLIENT_FIELDS = [
  { key: 'name', label: 'Business name', required: true },
  { key: 'ownerName', label: 'Owner name', required: true },
  { key: 'ownerEmail', label: 'Owner email', required: true },
  { key: 'phone', label: 'Phone' },
  { key: 'address', label: 'Address' },
];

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
        <h1 className="page-title">Clients</h1>
        <p className="page-subtitle">
          Click a client to open full Super Admin setup: database, integrations, modules, and billing.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" className="input" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>
      {error ? <p className="alert alert-error">{error}</p> : null}
      {message ? <p className="alert alert-success">{message}</p> : null}

      <form onSubmit={createClient} className="card grid gap-4 p-5 md:grid-cols-3">
        <h2 className="section-title md:col-span-3">Add a client</h2>
        {CLIENT_FIELDS.map(({ key, label, required }) => (
          <label key={key} className="field-label">
            {label}
            {required ? ' *' : ''}
            <input
              required={required}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              className="input mt-1 w-full font-normal"
            />
          </label>
        ))}
        <label className="field-label">
          Plan
          <select
            value={form.planCode}
            onChange={(e) => setForm({ ...form, planCode: e.target.value })}
            className="input mt-1 w-full font-normal"
          >
            {plans.map((plan) => (
              <option key={plan.id} value={plan.code}>
                {plan.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex justify-end md:col-span-3">
          <button type="submit" className="btn btn-primary">
            Add client
          </button>
        </div>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="table-head">
            <tr>
              <th className="px-4 py-2.5">Client</th>
              <th className="px-4 py-2.5">Plan</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Onboarding</th>
              <th className="px-4 py-2.5">Database</th>
              <th className="px-4 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client) => (
              <tr
                key={client.id}
                className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                onClick={() => navigate(`/platform/clients/${client.id}`)}
              >
                <td className="px-4 py-3">
                  <Link
                    to={`/platform/clients/${client.id}`}
                    className="font-medium text-slate-900 underline-offset-2 hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {client.name}
                  </Link>
                  <div className="text-xs text-slate-500">{client.owner?.email}</div>
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <select
                    value={client.subscription?.plan?.code || ''}
                    onChange={(e) => assignPlan(client.id, e.target.value, e)}
                    className="input input-sm"
                  >
                    {plans.map((plan) => (
                      <option key={plan.id} value={plan.code}>
                        {plan.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={client.status} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={client.onboardingStatus} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={client.database?.statusLabel || 'Not Configured'} />
                </td>
                <td className="whitespace-nowrap px-4 py-2 space-x-3" onClick={(e) => e.stopPropagation()}>
                  <Link to={`/platform/clients/${client.id}`} className="link-action">
                    Open
                  </Link>
                  <button type="button" className="link-danger" onClick={(e) => setStatus(client.id, 'suspended', e)}>
                    Suspend
                  </button>
                  <button type="button" className="link-action" onClick={(e) => setStatus(client.id, 'active', e)}>
                    Activate
                  </button>
                </td>
              </tr>
            ))}
            {!clients.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                  {q || statusFilter ? 'No clients match these filters.' : 'No clients yet. Add the first one above.'}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
