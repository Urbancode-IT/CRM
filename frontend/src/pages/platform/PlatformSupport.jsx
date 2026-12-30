import { useEffect, useState } from 'react';
import api from '../../services/api';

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
      <h1 className="text-xl font-semibold">Support</h1>
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      <form onSubmit={createTicket} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <input
          required
          placeholder="Subject"
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <textarea
          placeholder="Details"
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          className="h-24 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
          Create ticket
        </button>
      </form>
      {!tickets.length ? <p className="text-sm text-slate-500">No support tickets yet.</p> : null}
      {tickets.map((ticket) => (
        <div key={ticket.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div className="font-medium">{ticket.subject}</div>
          <div className="text-slate-500">{ticket.status} · {ticket.priority}</div>
          <p className="mt-2 text-slate-700">{ticket.body}</p>
          <button
            type="button"
            className="mt-2 text-xs underline"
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
