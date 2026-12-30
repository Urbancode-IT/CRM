import { useEffect, useState } from 'react';
import api from '../services/api';
import EmptyState from '../components/EmptyState';

export default function ParentsPage() {
  const [parents, setParents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', phone: '', email: '' });

  async function load() {
    const res = await api.get('/parents');
    setParents(res.data.parents || []);
  }

  useEffect(() => {
    load()
      .catch((err) => setError(err.response?.data?.message || 'Failed to load parents'))
      .finally(() => setLoading(false));
  }, []);

  async function createParent(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/parents', form);
      setForm({ name: '', phone: '', email: '' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save parent');
    }
  }

  return (
    <div>
      <h1 className="text-xl font-semibold">Parents</h1>
      <p className="mt-1 text-sm text-slate-500">Parent records linked to students in this workspace.</p>
      {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
      <form onSubmit={createParent} className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-4">
        <input
          required
          placeholder="Parent name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <input
          placeholder="Phone"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <input
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
          Add parent
        </button>
      </form>
      {!loading && !parents.length ? (
        <div className="mt-4">
          <EmptyState title="No parents yet" description="Parent contacts appear after students include parent details." />
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Parent</th>
                <th className="px-4 py-2">Contact</th>
                <th className="px-4 py-2">Students</th>
              </tr>
            </thead>
            <tbody>
              {parents.map((parent) => (
                <tr key={parent.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium">
                    {parent.name}
                    {parent.notes ? <div className="text-xs font-normal text-slate-500">{parent.notes}</div> : null}
                  </td>
                  <td className="px-4 py-2">
                    {parent.phone || '—'} {parent.email ? `· ${parent.email}` : ''}
                  </td>
                  <td className="px-4 py-2">
                    {(parent.linkedStudents || []).map((s) => s.name).join(', ') || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
