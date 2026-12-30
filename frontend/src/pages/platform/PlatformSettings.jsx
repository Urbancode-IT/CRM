import { useEffect, useState } from 'react';
import api from '../../services/api';

export default function PlatformSettings() {
  const [settings, setSettings] = useState([]);
  const [form, setForm] = useState({ key: '', value: '{}' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    const res = await api.get('/platform/settings');
    setSettings(res.data.settings || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load settings'));
  }, []);

  async function save(e) {
    e.preventDefault();
    setError('');
    try {
      const value = JSON.parse(form.value);
      await api.put('/platform/settings', { key: form.key, value });
      setMessage('Setting saved.');
      setForm({ key: '', value: '{}' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not save setting');
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="page-title">Platform settings</h1>
      {error ? <p className="alert alert-error">{error}</p> : null}
      {message ? <p className="alert alert-success">{message}</p> : null}
      <form onSubmit={save} className="card grid gap-4 p-5">
        <label className="field-label mb-0">
          Key
          <input
            required
            placeholder="support_email"
            value={form.key}
            onChange={(e) => setForm({ ...form, key: e.target.value })}
            className="input mt-1 w-full font-normal"
          />
        </label>
        <label className="field-label mb-0">
          Value (JSON)
          <textarea
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            className="input mt-1 h-24 w-full font-mono font-normal"
          />
        </label>
        <button type="submit" className="btn btn-primary justify-self-end">
          Save setting
        </button>
      </form>
      {!settings.length ? <p className="text-sm text-slate-500">No platform settings stored yet.</p> : null}
      {settings.map((row) => (
        <div key={row.id} className="card p-4 text-sm">
          <div className="font-semibold text-slate-900">{row.key}</div>
          <pre className="mt-2 overflow-auto text-xs text-slate-600">{JSON.stringify(row.value, null, 2)}</pre>
        </div>
      ))}
    </div>
  );
}
