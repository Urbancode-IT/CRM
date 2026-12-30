import { useEffect, useState } from 'react';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import PageHeader from '../../components/PageHeader';
import AddDialog from '../../components/AddDialog';
import EmptyState from '../../components/EmptyState';
import { confirmAction } from '../../components/confirmAction';

export default function PlatformSupport() {
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState({ subject: '', body: '', tenantId: '' });
  const [error, setError] = useState('');

  async function load() {
    const res = await api.get('/platform/tickets');
    setTickets(res.data.tickets || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load tickets'));
  }, []);

  async function createTicket(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/platform/tickets', form);
      setForm({ subject: '', body: '', tenantId: '' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create ticket');
      return false;
    }
  }

  async function setStatus(id, status) {
    await api.patch(`/platform/tickets/${id}`, { status });
    await load();
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Support" subtitle="Tickets raised for clients." />
      {error ? <p className="alert alert-error">{error}</p> : null}
      <AddDialog
        label="Create ticket"
        title="New support ticket"
        submitLabel="Create ticket"
        error={error}
        onSubmit={createTicket}
      >
        <label className="field-label mb-0 sm:col-span-2">
          Subject
          <input
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="input mt-1 w-full font-normal"
          />
        </label>
        <label className="field-label mb-0 sm:col-span-2">
          Details
          <textarea
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            className="input mt-1 h-24 w-full font-normal"
          />
        </label>
      </AddDialog>
      {!tickets.length ? (
        <EmptyState
          title="No support tickets"
          description="Tickets you create for clients are listed here."
        />
      ) : null}
      {tickets.map((ticket) => (
        <div key={ticket.id} className="list-row text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-semibold text-slate-900">{ticket.subject}</span>
            <StatusBadge status={ticket.status} />
            {ticket.priority ? (
              <span className="text-xs text-slate-500">Priority: {ticket.priority}</span>
            ) : null}
          </div>
          <p className="mt-2 text-slate-700">{ticket.body}</p>
          <button
            type="button"
            className="link-action mt-2"
            onClick={async () => {
              const ok = await confirmAction({
                title: 'Close ticket',
                message: `Close “${ticket.subject}”?`,
                confirmLabel: 'Close ticket',
                danger: false,
              });
              if (ok) setStatus(ticket.id, 'closed');
            }}
          >
            Close
          </button>
        </div>
      ))}
    </div>
  );
}
