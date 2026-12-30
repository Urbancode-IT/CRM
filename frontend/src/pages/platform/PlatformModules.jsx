import { useEffect, useState } from 'react';
import api from '../../services/api';

export default function PlatformModules() {
  const [modules, setModules] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/platform/modules')
      .then((res) => setModules(res.data.modules || []))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load modules'));
  }, []);

  return (
    <div>
      <h1 className="text-xl font-semibold">Module registry</h1>
      {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2">Key</th>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Route</th>
              <th className="px-4 py-2">Active</th>
            </tr>
          </thead>
          <tbody>
            {modules.map((mod) => (
              <tr key={mod.id} className="border-t border-slate-100">
                <td className="px-4 py-2">{mod.key}</td>
                <td className="px-4 py-2">{mod.name}</td>
                <td className="px-4 py-2">{mod.route}</td>
                <td className="px-4 py-2">
                  <button
                    type="button"
                    className="text-xs underline"
                    onClick={async () => {
                      await api.patch(`/platform/modules/${mod.id}`, { isActive: !mod.isActive });
                      const res = await api.get('/platform/modules');
                      setModules(res.data.modules || []);
                    }}
                  >
                    {mod.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
