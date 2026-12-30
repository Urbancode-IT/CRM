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
      <h1 className="text-xl font-semibold">Platform settings</h1>
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      <form onSubmit={save} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <input
          required
          placeholder="Key"
          value={form.key}
          onChange={(e) => setForm({ ...form, key: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <textarea
          value={form.value}
          onChange={(e) => setForm({ ...form, value: e.target.value })}
          className="h-24 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
          Save setting
        </button>
      </form>
      {!settings.length ? <p className="text-sm text-slate-500">No platform settings stored yet.</p> : null}
      {settings.map((row) => (
        <div key={row.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div className="font-medium">{row.key}</div>
          <pre className="mt-2 overflow-auto text-xs text-slate-600">{JSON.stringify(row.value, null, 2)}</pre>
        </div>
      ))}
    </div>
  );
}
