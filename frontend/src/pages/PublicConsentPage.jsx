import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';

function apiBase() {
  const configured = import.meta.env.VITE_API_URL;
  if (configured) return String(configured).replace(/\/$/, '');
  return '/api';
}

export default function PublicConsentPage() {
  const { slug, formId } = useParams();
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ signerName: '', phone: '', studentName: '' });

  useEffect(() => {
    axios
      .get(`${apiBase()}/public/consent/${slug}/${formId}`)
      .then((r) => setMeta(r.data))
      .catch((err) => setError(err.response?.data?.message || 'Form not found'));
  }, [slug, formId]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await axios.post(`${apiBase()}/public/consent/${slug}/${formId}`, form);
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Consent form</p>
        <h1 className="mt-1 font-display text-xl font-semibold text-slate-900">
          {meta?.form?.title || 'Consent'}
        </h1>
        <p className="text-sm text-slate-500">{meta?.centre}</p>
        {error ? <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
        {meta?.form?.body ? (
          <div className="mt-4 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            {meta.form.body}
          </div>
        ) : null}
        {done ? (
          <p className="mt-4 text-sm text-emerald-800">Thank you — consent recorded.</p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <input
              required
              placeholder="Your full name"
              value={form.signerName}
              onChange={(e) => setForm({ ...form, signerName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              placeholder="Student name"
              value={form.studentName}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy || !meta}
              className="w-full rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'I agree / Sign'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
