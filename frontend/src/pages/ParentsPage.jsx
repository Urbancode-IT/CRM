import { useEffect, useState } from 'react';
import api from '../services/api';
import EmptyState from '../components/EmptyState';
import EditDialog from '../components/EditDialog';
import { useAuth } from '../context/AuthContext';
import { isWorkspaceStaff } from '../utils/roles';
import { toastError, toastSuccess } from '../utils/toast';
import PageHeader from '../components/PageHeader';
import AddDialog, { FormField } from '../components/AddDialog';
import { NameCell } from '../components/Avatar';

const PARENT_FIELDS = [
  { key: 'name', label: 'Parent name', required: true, wide: true },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'notes', label: 'Notes', wide: true },
];

const STUDENT_PARENT_FIELDS = { name: 'parentName', phone: 'parentPhone', email: 'parentEmail' };
const clean = (value) => String(value || '').trim();

/** The same contact is stored on each student. Returns the student fields that still hold the old value. */
function studentContactChanges(student, before, after) {
  const samePerson =
    (clean(before.phone) && clean(student.parentPhone) === clean(before.phone)) ||
    (clean(before.email) && clean(student.parentEmail) === clean(before.email));
  if (!samePerson) return {};
  const changes = {};
  for (const [key, studentKey] of Object.entries(STUDENT_PARENT_FIELDS)) {
    if (clean(after[key]) !== clean(before[key]) && clean(student[studentKey]) === clean(before[key])) {
      changes[studentKey] = clean(after[key]);
    }
  }
  return changes;
}

export default function ParentsPage() {
  const { user } = useAuth();
  const canEdit = isWorkspaceStaff(user);
  const [editing, setEditing] = useState(null);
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
      return false;
    }
  }

  async function saveParent(values) {
    const before = editing;
    if (before.linkedStudents?.length && !clean(values.phone) && !clean(values.email)) {
      throw new Error('Keep a phone number or an email, because students are linked to this parent.');
    }
    const detail = await api.get(`/parents/${before.id}`);
    await api.patch(`/parents/${before.id}`, values);
    // Reminders use the contact saved on the student, so it has to change with the parent.
    const updates = (detail.data.parent.linkedStudents || [])
      .map((student) => ({ id: student.id, changes: studentContactChanges(student, before, values) }))
      .filter((u) => Object.keys(u.changes).length);
    const results = await Promise.allSettled(updates.map((u) => api.put(`/students/${u.id}`, u.changes)));
    setEditing(null);
    if (results.some((r) => r.status === 'rejected')) {
      toastError(
        'Parent saved, but the contact on some students was not updated. Please edit those students.'
      );
    } else {
      toastSuccess('Parent updated');
    }
    await load();
  }

  return (
    <div>
      <PageHeader title="Parents" subtitle="Parent records linked to students in this workspace." />
      {error ? <p className="alert alert-error mt-3">{error}</p> : null}
      <AddDialog label="Add parent" submitLabel="Add parent" error={error} onSubmit={createParent}>
        <FormField label="Parent name *">
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="Phone">
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="Email">
          <input
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="input"
          />
        </FormField>
      </AddDialog>
      {!loading && !parents.length ? (
        <div className="mt-4">
          <EmptyState
            title="No parents yet"
            description="Parent contacts appear after students include parent details."
          />
        </div>
      ) : (
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="table-head">
              <tr>
                <th className="px-4 py-2">Parent</th>
                <th className="px-4 py-2">Contact</th>
                <th className="px-4 py-2">Students</th>
                {canEdit ? <th className="px-4 py-2 text-right">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {parents.map((parent) => (
                <tr key={parent.id} className="border-t border-slate-100">
                  <td className="px-4 py-2">
                    <NameCell name={parent.name} sub={parent.notes} />
                  </td>
                  <td className="px-4 py-2">
                    {parent.phone || '—'} {parent.email ? `· ${parent.email}` : ''}
                  </td>
                  <td className="px-4 py-2">
                    {(parent.linkedStudents || []).map((s) => s.name).join(', ') || '—'}
                  </td>
                  {canEdit ? (
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        aria-label={`Edit ${parent.name}`}
                        onClick={() => setEditing(parent)}
                        className="btn btn-secondary btn-sm"
                      >
                        Edit
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <EditDialog
        open={Boolean(editing)}
        title="Edit parent"
        fields={PARENT_FIELDS}
        initial={editing}
        note={editing?.linkedStudents?.length ? 'The linked students get the same contact details.' : ''}
        onSave={saveParent}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
