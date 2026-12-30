import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { DoneMessage, PublicLayout } from '../components/AuthLayout';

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
    <PublicLayout
      eyebrow="Consent form"
      icon="page"
      title={meta?.form?.title || 'Consent'}
      subtitle={meta?.centre}
    >
      {error ? <div className="alert alert-error mb-4">{error}</div> : null}
      {meta?.form?.body ? (
        <div className="mt-4 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          {meta.form.body}
        </div>
      ) : null}
      {done ? (
        <DoneMessage title="Thank you, consent recorded" />
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="field-label">
            Your full name *
            <input
              required
              value={form.signerName}
              onChange={(e) => setForm({ ...form, signerName: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            Phone
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            Student name
            <input
              value={form.studentName}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <button type="submit" disabled={busy || !meta} className="btn btn-primary w-full">
            {busy ? 'Saving…' : 'I agree / Sign'}
          </button>
        </form>
      )}
    </PublicLayout>
  );
}
