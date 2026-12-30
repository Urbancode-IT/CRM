import { useEffect, useState } from 'react';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';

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
    }
  }

  async function setStatus(id, status) {
    await api.patch(`/platform/tickets/${id}`, { status });
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="page-title">Support</h1>
      {error ? <p className="alert alert-error">{error}</p> : null}
      <form onSubmit={createTicket} className="card grid gap-4 p-5">
        <label className="field-label mb-0">
          Subject
          <input
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="input mt-1 w-full font-normal"
          />
        </label>
        <label className="field-label mb-0">
          Details
          <textarea
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            className="input mt-1 h-24 w-full font-normal"
          />
        </label>
        <button type="submit" className="btn btn-primary justify-self-end">
          Create ticket
        </button>
      </form>
      {!tickets.length ? <p className="text-sm text-slate-500">No support tickets yet.</p> : null}
      {tickets.map((ticket) => (
        <div key={ticket.id} className="card p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">{ticket.subject}</span>
            <StatusBadge status={ticket.status} />
            {ticket.priority ? <span className="text-xs text-slate-500">Priority: {ticket.priority}</span> : null}
          </div>
          <p className="mt-2 text-slate-700">{ticket.body}</p>
          <button
            type="button"
            className="link-action mt-2"
            onClick={() => {
              if (window.confirm('Close this ticket?')) setStatus(ticket.id, 'closed');
            }}
          >
            Close
          </button>
        </div>
      ))}
    </div>
  );
}
