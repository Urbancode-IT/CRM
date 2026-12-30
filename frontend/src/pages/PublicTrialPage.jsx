import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { DoneMessage, PublicLayout } from '../components/AuthLayout';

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
    <PublicLayout eyebrow="Book a trial class" icon="calendar" title={meta?.name || 'Centre'}>
      {error ? <div className="alert alert-error mb-4">{error}</div> : null}
      {done ? (
        <DoneMessage title="Request received">The centre will contact you on WhatsApp / phone.</DoneMessage>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <label className="field-label">
            Student name *
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            Phone *
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            Parent name
            <input
              value={form.parentName}
              onChange={(e) => setForm({ ...form, parentName: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            Email (optional)
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            Grade / level
            <input
              value={form.grade}
              onChange={(e) => setForm({ ...form, grade: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            Preferred date
            <input
              type="date"
              value={form.preferredDate}
              onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <label className="field-label">
            Notes
            <textarea
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              rows={2}
              className="input mt-1.5 w-full font-normal"
            />
          </label>
          <button type="submit" disabled={busy || !meta} className="btn btn-primary w-full">
            {busy ? 'Sending…' : 'Request trial'}
          </button>
        </form>
      )}
    </PublicLayout>
  );
}
