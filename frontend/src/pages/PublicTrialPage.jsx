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
      <div className="card mx-auto w-full max-w-md p-5">
        <p className="text-xs font-semibold text-slate-500">Book a trial class</p>
        <h1 className="page-title mt-1">{meta?.name || 'Centre'}</h1>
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
              className="input w-full"
            />
            <input
              required
              placeholder="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input w-full"
            />
            <input
              placeholder="Parent name"
              value={form.parentName}
              onChange={(e) => setForm({ ...form, parentName: e.target.value })}
              className="input w-full"
            />
            <input
              placeholder="Email (optional)"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input w-full"
            />
            <input
              placeholder="Grade / level"
              value={form.grade}
              onChange={(e) => setForm({ ...form, grade: e.target.value })}
              className="input w-full"
            />
            <input
              type="date"
              value={form.preferredDate}
              onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
              className="input w-full"
            />
            <textarea
              placeholder="Notes"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              rows={2}
              className="input w-full"
            />
            <button
              type="submit"
              disabled={busy || !meta}
              className="btn btn-primary w-full"
            >
              {busy ? 'Sending…' : 'Request trial'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
