import { useEffect, useState } from 'react';
import api from '../services/api';
import ConfirmDialog from '../components/ConfirmDialog';
import { IconButton, PauseIcon, PlayIcon, TrashIcon } from '../components/icons';
import PageHeader from '../components/PageHeader';
import AddDialog, { FormField } from '../components/AddDialog';
import StatusBadge from '../components/StatusBadge';

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState([]);
  const [modules, setModules] = useState([]);
  const [form, setForm] = useState({
    name: '',
    trigger: 'create',
    module: '',
    actionType: 'create_task',
    actionTitle: 'Follow up task',
  });
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    const [w, m] = await Promise.all([api.get('/workflows'), api.get('/custom-modules')]);
    setWorkflows(w.data.workflows || []);
    setModules(m.data.modules || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load'));
  }, []);

  async function createWorkflow(e) {
    e.preventDefault();
    try {
      await api.post('/workflows', {
        name: form.name,
        trigger: form.trigger,
        module: form.module || undefined,
        actions: [
          {
            type: form.actionType,
            config:
              form.actionType === 'update_field'
                ? {
                    fieldKey: form.actionTitle.split('=')[0]?.trim() || 'status',
                    value: form.actionTitle.split('=')[1]?.trim() || 'done',
                  }
                : { title: form.actionTitle, message: form.actionTitle },
          },
        ],
        conditions: [],
        isActive: true,
      });
      setForm({
        name: '',
        trigger: 'create',
        module: '',
        actionType: 'create_task',
        actionTitle: 'Follow up task',
      });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Create failed');
      return false;
    }
  }

  async function toggle(wf) {
    await api.patch(`/workflows/${wf._id}`, { isActive: !wf.isActive });
    await load();
  }

  async function confirmRemove() {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await api.delete(`/workflows/${deleteId}`);
      setDeleteId(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Workflows" subtitle="Automate follow-ups when records change." />

      {error && <div className="alert alert-error">{error}</div>}

      <AddDialog
        label="Create workflow"
        title="New workflow"
        submitLabel="Create workflow"
        error={error}
        onSubmit={createWorkflow}
      >
        <FormField label="Workflow name *">
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="When it runs">
          <select
            value={form.trigger}
            onChange={(e) => setForm({ ...form, trigger: e.target.value })}
            className="input"
          >
            <option value="create">On create</option>
            <option value="update">On update</option>
            <option value="delete">On delete</option>
          </select>
        </FormField>
        <FormField label="Module">
          <select
            value={form.module}
            onChange={(e) => setForm({ ...form, module: e.target.value })}
            className="input"
          >
            <option value="">Any / system modules</option>
            {modules.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Action">
          <select
            value={form.actionType}
            onChange={(e) => setForm({ ...form, actionType: e.target.value })}
            className="input"
          >
            <option value="create_task">Create task</option>
            <option value="notify">Notify (email)</option>
            <option value="update_field">Update field</option>
          </select>
        </FormField>
        <FormField label="Action title" wide>
          <input
            value={form.actionTitle}
            onChange={(e) => setForm({ ...form, actionTitle: e.target.value })}
            className="input"
            placeholder="Action title (e.g. Welcome call) — student name auto-added"
          />
        </FormField>
      </AddDialog>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="table-head">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Trigger</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {workflows.map((wf) => (
              <tr key={wf._id} className="border-t border-slate-100">
                <td className="px-4 py-2 font-semibold text-slate-900">{wf.name}</td>
                <td className="px-4 py-2">On {wf.trigger}</td>
                <td className="px-4 py-2">
                  <StatusBadge status={wf.isActive ? 'active' : 'paused'} />
                </td>
                <td className="px-4 py-2">
                  <div className="flex items-center gap-1">
                    <IconButton label={wf.isActive ? 'Pause' : 'Enable'} onClick={() => toggle(wf)}>
                      {wf.isActive ? <PauseIcon /> : <PlayIcon />}
                    </IconButton>
                    <IconButton label="Delete" tone="danger" onClick={() => setDeleteId(wf._id)}>
                      <TrashIcon />
                    </IconButton>
                  </div>
                </td>
              </tr>
            ))}
            {workflows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                  No workflows yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete workflow"
        message="Delete this workflow? This cannot be undone."
        confirmLabel="Delete"
        busy={deleting}
        onClose={() => {
          if (!deleting) setDeleteId(null);
        }}
        onConfirm={confirmRemove}
      />
    </div>
  );
}
