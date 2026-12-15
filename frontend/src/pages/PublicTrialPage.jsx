import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';

function apiBase() {
  const configured = import.meta.env.VITE_API_URL;
  if (configured) return String(configured).replace(/\/$/, '');
  return '/api';
}

export default function PublicTrialPage() {
  const { slug } = useParams();
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    parentName: '',
    grade: '',
    preferredDate: '',
    note: '',
  });

  useEffect(() => {
    axios
      .get(`${apiBase()}/public/trials/${slug}`)
      .then((r) => setMeta(r.data))
      .catch((err) => setError(err.response?.data?.message || 'Centre not found'));
  }, [slug]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await axios.post(`${apiBase()}/public/trials/${slug}`, form);
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Book a trial class</p>
        <h1 className="mt-1 font-display text-xl font-semibold text-slate-900">{meta?.name || 'Centre'}</h1>
        {error ? <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
        {done ? (
          <p className="mt-4 text-sm text-emerald-800">
            Request received. The centre will contact you on WhatsApp / phone.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <input
              required
              placeholder="Student name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Parent name"
              value={form.parentName}
              onChange={(e) => setForm({ ...form, parentName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Email (optional)"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Grade / level"
              value={form.grade}
              onChange={(e) => setForm({ ...form, grade: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={form.preferredDate}
              onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              placeholder="Notes"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              rows={2}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy || !meta}
              className="w-full rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Sending…' : 'Request trial'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
