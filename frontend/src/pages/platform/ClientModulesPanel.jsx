import { useEffect, useState } from 'react';
import api from '../../services/api';
import ConfirmDialog from '../../components/ConfirmDialog';
import { getApiErrorMessage } from '../../utils/apiError';

/** Turn modules on or off for one client. `current`: [{ key, enabled }] from the client detail API. */
export default function ClientModulesPanel({ tenantId, current, onChanged }) {
  const [modules, setModules] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    api
      .get('/platform/modules')
      .then((res) => setModules(res.data.modules || []))
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load modules')));
  }, []);

  // A client with no module rows yet has access to everything.
  const saved = new Set(
    current.length ? current.filter((m) => m.enabled).map((m) => m.key) : modules.map((m) => m.key)
  );
  const savedKey = [...saved].sort().join(',');
  useEffect(() => {
    setSelected(new Set(savedKey ? savedKey.split(',') : []));
  }, [savedKey]);

  const turnedOn = modules.filter((m) => selected.has(m.key) && !saved.has(m.key));
  const turnedOff = modules.filter((m) => !selected.has(m.key) && saved.has(m.key));
  const changed = turnedOn.length + turnedOff.length > 0;

  function toggle(key) {
    setMessage('');
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      await api.put(`/platform/clients/${tenantId}/modules`, { moduleKeys: [...selected] });
      await onChanged();
      setMessage('Modules updated.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update modules'));
    } finally {
      setBusy(false);
      setConfirmOpen(false);
    }
  }

  const names = (list) => list.map((m) => m.name).join(', ');

  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold">Modules</h3>
      <p className="mt-1 text-xs text-slate-500">
        Tick the modules this client can use, then save. Turning a module off hides it and keeps its data.
      </p>
      {error ? <p className="alert alert-error mt-3">{error}</p> : null}
      {message ? <p className="alert alert-success mt-3">{message}</p> : null}
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((mod) => (
          <label
            key={mod.key}
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
          >
            <input
              type="checkbox"
              checked={selected.has(mod.key)}
              disabled={busy}
              onChange={() => toggle(mod.key)}
            />
            <span className="min-w-0 flex-1">{mod.name}</span>
            {!mod.isActive || !mod.isAvailable ? (
              <span className="badge badge-neutral">Off for all clients</span>
            ) : null}
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || !changed || !selected.size}
          onClick={() => setConfirmOpen(true)}
          className="btn btn-primary"
        >
          Save modules
        </button>
        {changed ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => setSelected(new Set(saved))}
            className="btn btn-secondary"
          >
            Undo changes
          </button>
        ) : null}
        {modules.length && !selected.size ? (
          <p className="text-xs text-slate-500">
            Keep at least one module on. To block the client fully, use Suspend client.
          </p>
        ) : null}
      </div>
      <ConfirmDialog
        open={confirmOpen}
        title="Change modules for this client?"
        message={[
          turnedOff.length ? `Turn off: ${names(turnedOff)}.` : '',
          turnedOn.length ? `Turn on: ${names(turnedOn)}.` : '',
          'The change applies immediately.',
        ]
          .filter(Boolean)
          .join(' ')}
        confirmLabel="Save modules"
        danger={turnedOff.length > 0}
        busy={busy}
        onClose={() => setConfirmOpen(false)}
        onConfirm={save}
      />
    </div>
  );
}
