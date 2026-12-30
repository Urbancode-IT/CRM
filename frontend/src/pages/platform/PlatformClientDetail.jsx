import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../services/api';
import { formatMoney } from '../../utils/format';
import StatusBadge from '../../components/StatusBadge';
import EditDialog from '../../components/EditDialog';
import ClientModulesPanel from './ClientModulesPanel';
import DatabaseConfigPanel from './DatabaseConfigPanel';
import IntegrationConfigPanel from './IntegrationConfigPanel';
import Avatar from '../../components/Avatar';
import { NavIcon } from '../../components/icons';
import { confirmAction } from '../../components/confirmAction';

const CLIENT_FIELDS = [
  { key: 'name', label: 'Business name', required: true, wide: true },
  { key: 'ownerName', label: 'Owner name', required: true },
  { key: 'ownerEmail', label: 'Owner email', type: 'email', required: true },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'address', label: 'Address' },
];

export default function PlatformClientDetail() {
  const { id } = useParams();
  const [client, setClient] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);

  async function load() {
    const res = await api.get(`/platform/clients/${id}`);
    setClient(res.data.client);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load client'));
  }, [id]);

  async function saveClient(values) {
    await api.patch(`/platform/clients/${id}`, {
      name: values.name.trim(),
      owner: {
        name: values.ownerName.trim(),
        email: values.ownerEmail.trim(),
        phone: values.phone.trim(),
        address: values.address.trim(),
      },
    });
    setEditing(false);
    setMessage('Client details updated.');
    await load();
  }

  async function setSubscription(status) {
    const ok = await confirmAction({
      title: 'Change subscription',
      message: `Set subscription to ${status}? Client CRM data will not be deleted.`,
      confirmLabel: 'Change',
      danger: false,
    });
    if (!ok) return;
    await api.patch(`/platform/clients/${id}/subscription`, { status });
    setMessage('Subscription updated. Client data was not deleted.');
    await load();
  }

  async function setClientStatus(status) {
    const suspend = status === 'suspended';
    const ok = await confirmAction({
      title: suspend ? 'Suspend client' : 'Activate client',
      message: suspend
        ? 'Its users cannot use the CRM until you activate it again.'
        : 'Its users can use the CRM again.',
      confirmLabel: suspend ? 'Suspend' : 'Activate',
      danger: suspend,
    });
    if (!ok) return;
    await api.patch(`/platform/clients/${id}/status`, { status });
    setMessage(`Client marked ${status}.`);
    await load();
  }

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!client) return <p className="text-sm text-slate-500">Loading client...</p>;

  const integrationRows = client.integrations || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/platform/clients" className="link-action inline-flex items-center gap-1.5">
            <NavIcon name="back" className="h-4 w-4" />
            Back to clients
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Avatar name={client.name} className="h-12 w-12 text-base" />
            <h1 className="page-title">{client.name}</h1>
            <StatusBadge status={client.status} />
          </div>
          <p className="page-subtitle">
            Super Admin setup only. Client users see connection status, not API keys or database URLs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => setEditing(true)}>
            Edit details
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setClientStatus('active')}>
            Activate client
          </button>
          <button type="button" className="btn btn-soft-red" onClick={() => setClientStatus('suspended')}>
            Suspend client
          </button>
        </div>
      </div>

      {message ? <p className="alert alert-success">{message}</p> : null}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-slate-900">Overview</h2>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Info label="Status" value={<StatusBadge status={client.status} />} />
          <Info label="Plan" value={client.subscription?.plan?.name || '—'} />
          <Info label="Subscription" value={<StatusBadge status={client.subscription?.status} />} />
          <Info
            label="Database"
            value={<StatusBadge status={client.database?.statusLabel || 'Not Configured'} />}
          />
          <Info
            label="Owner"
            value={[client.owner?.name, client.owner?.email].filter(Boolean).join(' · ') || '—'}
          />
          <Info label="Phone" value={client.owner?.phone || '—'} />
          <Info label="Address" value={client.owner?.address || '—'} />
          <Info label="Slug" value={client.slug || '—'} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-slate-900">Database</h2>
        <DatabaseConfigPanel
          tenantId={client.id}
          database={client.database}
          sharedRecordCounts={client.sharedRecordCounts}
          onChanged={load}
        />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-slate-900">Integrations</h2>
        <IntegrationConfigPanel tenantId={client.id} onChanged={load} />
        {integrationRows.length ? (
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Saved integration records</h3>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {integrationRows.map((row) => (
                <div key={row.id} className="rounded-xl border border-slate-100 px-3 py-2 text-sm">
                  <div className="font-medium">
                    {row.type} · {row.provider}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    <StatusBadge status={row.status} />
                  </div>
                  {row.lastError ? <div className="text-xs text-rose-600">{row.lastError}</div> : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-slate-900">Modules and billing</h2>
        <ClientModulesPanel tenantId={client.id} current={client.modules || []} onChanged={load} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => setSubscription('active')}>
            Reactivate subscription
          </button>
          <button type="button" className="btn btn-soft-red" onClick={() => setSubscription('suspended')}>
            Suspend subscription
          </button>
        </div>
        {(client.invoices || []).length ? (
          <div className="card p-4">
            <h3 className="text-sm font-semibold">Recent invoices</h3>
            <ul className="mt-2 divide-y divide-slate-100 text-sm text-slate-600">
              {client.invoices.slice(0, 5).map((invoice) => (
                <li key={invoice.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{invoice.createdAt ? new Date(invoice.createdAt).toLocaleDateString() : '—'}</span>
                  <span className="ml-auto font-semibold text-slate-900">{formatMoney(invoice.amount)}</span>
                  <StatusBadge status={invoice.status} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <p className="text-xs text-slate-500">
        Student and fee rows are never shown here. Configure database and integrations only as Super Admin.
      </p>
      <EditDialog
        open={editing}
        title="Edit client details"
        fields={CLIENT_FIELDS}
        initial={{
          name: client.name,
          ownerName: client.owner?.name,
          ownerEmail: client.owner?.email,
          phone: client.owner?.phone,
          address: client.owner?.address,
        }}
        note="This changes the contact details only. The owner still signs in with the same login email."
        onSave={saveClient}
        onClose={() => setEditing(false)}
      />
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="card p-4">
      <div className="text-[13px] font-semibold text-slate-500">{label}</div>
      <div className="mt-1.5 break-words text-sm font-semibold text-slate-900">{value}</div>
    </div>
  );
}
