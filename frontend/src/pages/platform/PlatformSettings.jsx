import { useEffect, useState } from 'react';
import api from '../../services/api';
import PageHeader from '../../components/PageHeader';
import AddDialog from '../../components/AddDialog';
import EmptyState from '../../components/EmptyState';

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
      return false;
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Platform settings" subtitle="Values shared by the whole platform." />
      {error ? <p className="alert alert-error">{error}</p> : null}
      {message ? <p className="alert alert-success">{message}</p> : null}
      <AddDialog label="Add setting" submitLabel="Save setting" error={error} onSubmit={save}>
        <label className="field-label mb-0 sm:col-span-2">
          Key
          <input
            required
            placeholder="support_email"
            value={form.key}
            onChange={(e) => setForm({ ...form, key: e.target.value })}
            className="input mt-1 w-full font-normal"
          />
        </label>
        <label className="field-label mb-0 sm:col-span-2">
          Value (JSON)
          <textarea
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            className="input mt-1 h-24 w-full font-mono font-normal"
          />
        </label>
      </AddDialog>
      {!settings.length ? (
        <EmptyState title="No settings stored" description="Add a key and its JSON value." />
      ) : null}
      {settings.map((row) => (
        <div key={row.id} className="card p-4 text-sm">
          <div className="font-semibold text-slate-900">{row.key}</div>
          <pre className="mt-2 overflow-auto text-xs text-slate-600">
            {JSON.stringify(row.value, null, 2)}
          </pre>
        </div>
      ))}
    </div>
  );
}
