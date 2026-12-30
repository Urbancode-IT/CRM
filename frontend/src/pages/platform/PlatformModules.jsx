import { useEffect, useState } from 'react';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';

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
      <h1 className="page-title">Module registry</h1>
      <p className="page-subtitle">Turn a module off here to hide it on every plan.</p>
      {error ? <p className="alert alert-error mt-2">{error}</p> : null}
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="table-head">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Key</th>
              <th className="px-4 py-2">Route</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {modules.map((mod) => (
              <tr key={mod.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{mod.name}</td>
                <td className="px-4 py-3 text-slate-500">{mod.key}</td>
                <td className="px-4 py-3 text-slate-500">{mod.route}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={mod.isActive ? 'active' : 'inactive'} />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    className="link-action"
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
