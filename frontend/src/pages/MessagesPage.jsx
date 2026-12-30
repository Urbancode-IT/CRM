import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { formatDate } from '../utils/format';
import PageHeader from '../components/PageHeader';

export default function MessagesPage() {
  const [searchParams] = useSearchParams();
  const [templates, setTemplates] = useState([]);
  const [channels, setChannels] = useState({ whatsapp: false, sms: false });
  const [students, setStudents] = useState([]);
  const [history, setHistory] = useState([]);
  const [templateId, setTemplateId] = useState('fee_due');
  const [studentId, setStudentId] = useState(searchParams.get('student') || '');
  const [phone, setPhone] = useState('');
  const [channel, setChannel] = useState('whatsapp');
  const [body, setBody] = useState('');
  const [vars, setVars] = useState({ amount: '', date: '', month: '', year: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [useMetaTemplate, setUseMetaTemplate] = useState(false);

  function loadHistory() {
    api
      .get('/messages/history', { params: { limit: 20 } })
      .then((res) => setHistory(res.data.items || []))
      .catch(() => setHistory([]));
  }

  useEffect(() => {
    Promise.all([api.get('/messages/templates'), api.get('/students', { params: { status: 'active' } })])
      .then(([t, s]) => {
        setTemplates(t.data.templates || []);
        setChannels(t.data.channels || {});
        const list = Array.isArray(s.data) ? s.data : s.data.items || [];
        setStudents(list);
        const first = (t.data.templates || []).find((x) => x.id === 'fee_due');
        if (first) setBody(first.body);
        const preselect = searchParams.get('student');
        if (preselect && list.some((x) => x._id === preselect)) setStudentId(preselect);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load messages'));
    loadHistory();
  }, [searchParams]);

  const selectedStudent = useMemo(() => students.find((s) => s._id === studentId), [students, studentId]);

  useEffect(() => {
    if (!selectedStudent) return;
    setPhone(selectedStudent.parentPhone || selectedStudent.phone || '');
    const now = new Date();
    setVars((v) => ({
      ...v,
      amount: String(selectedStudent.monthlyFee ?? v.amount ?? ''),
      month: String(now.getMonth() + 1),
      year: String(now.getFullYear()),
      date: now.toLocaleDateString('en-IN'),
    }));
  }, [selectedStudent]);

  function applyTemplate(id) {
    setTemplateId(id);
    const t = templates.find((x) => x.id === id);
    setBody(t?.body || '');
  }

  async function handleSend(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSending(true);
    try {
      const res = await api.post('/messages/send', {
        templateId,
        channel,
        studentId: studentId || undefined,
        phone: phone || undefined,
        body,
        vars,
        useMetaTemplate: useMetaTemplate || undefined,
      });
      setMessage(
        res.data.note
          ? `${res.data.note}. Preview logged.`
          : res.data.metaTemplate
            ? `Sent via Meta template “${res.data.metaTemplate}”.`
            : 'Message sent (or queued).'
      );
      loadHistory();
    } catch (err) {
      setError(err.response?.data?.message || 'Send failed');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Messages"
        subtitle="Quick WhatsApp / SMS templates for fees, attendance, and demos."
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className={`badge ${channels.whatsapp ? 'badge-good' : 'badge-neutral'}`}>
          WhatsApp {channels.whatsapp ? 'connected' : 'off — waiting for platform setup'}
        </span>
        <span className={`badge ${channels.sms ? 'badge-good' : 'badge-neutral'}`}>
          SMS {channels.sms ? 'connected' : 'off — waiting for platform setup'}
        </span>
        <Link to="/account?section=sys-integrations" className="link-action">
          View status
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="card flex gap-1 self-start overflow-x-auto p-2 lg:flex-col">
          <p className="hidden px-3 pb-1 pt-2 text-sm font-semibold text-slate-500 lg:block">Templates</p>
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTemplate(t.id)}
              className={`shrink-0 rounded-xl px-3 py-2 text-left text-sm transition-colors lg:w-full ${
                templateId === t.id ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="block font-medium">{t.name}</span>
              <span className="text-xs capitalize text-slate-500">{t.category}</span>
            </button>
          ))}
        </aside>

        <form onSubmit={handleSend} className="card space-y-4 p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="field-label">Student (optional)</span>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="input w-full"
              >
                <option value="">Manual phone only</option>
                {students.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="field-label">Phone</span>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="input w-full"
              />
            </label>
            <label className="text-sm">
              <span className="field-label">Channel</span>
              <select value={channel} onChange={(e) => setChannel(e.target.value)} className="input w-full">
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
                <option value="both">Both</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="field-label">Amount (₹)</span>
              <input
                value={vars.amount}
                onChange={(e) => setVars({ ...vars, amount: e.target.value })}
                className="input w-full"
              />
            </label>
          </div>

          <label className="block text-sm">
            <span className="field-label">Message</span>
            <textarea
              required={!useMetaTemplate}
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="input w-full leading-relaxed"
            />
            <span className="mt-1 block text-xs text-slate-500">
              Tokens: {'{{parentName}} {{studentName}} {{amount}} {{month}} {{year}} {{date}} {{centreName}}'}
            </span>
          </label>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={useMetaTemplate}
              onChange={(e) => setUseMetaTemplate(e.target.checked)}
            />
            Send as mapped Meta template (Centre desk → WhatsApp sync)
          </label>

          <button type="submit" disabled={sending} className="btn btn-primary">
            {sending ? 'Sending…' : 'Send message'}
          </button>
        </form>
      </div>

      <section className="card p-6">
        <h2 className="section-title">Recent sends</h2>
        <p className="mt-1 text-xs text-slate-500">Delivery is logged even when WhatsApp/SMS env is off.</p>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No messages sent yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div>
                  <p className="font-medium text-slate-800">
                    {(h.meta?.channel || 'message').toString()} · {h.meta?.templateId || h.action}
                  </p>
                  <p className="text-xs text-slate-500">
                    {h.meta?.phone || '—'} · by {h.user?.name || 'Staff'}
                  </p>
                </div>
                <span className="text-xs text-slate-400">{formatDate(h.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
