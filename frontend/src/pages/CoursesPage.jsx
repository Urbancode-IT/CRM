import { useEffect, useState } from 'react';
import api from '../services/api';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import EditDialog from '../components/EditDialog';
import { IconButton, PencilIcon, TrashIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../utils/apiError';
import { isWorkspaceAdmin } from '../utils/roles';
import { toastError, toastSuccess } from '../utils/toast';
import PageHeader from '../components/PageHeader';
import AddDialog, { FormField } from '../components/AddDialog';

const COURSE_FIELDS = [
  { key: 'name', label: 'Course name', required: true, wide: true },
  { key: 'subjects', label: 'Subjects (separate with commas)', wide: true },
  { key: 'durationWeeks', label: 'Duration (weeks)', type: 'number', min: 0 },
  { key: 'fee', label: 'Fee', type: 'number', min: 0, step: 'any' },
  {
    key: 'status',
    label: 'Status',
    options: [
      ['active', 'Active'],
      ['inactive', 'Inactive'],
    ],
  },
  { key: 'notes', label: 'Notes', wide: true },
];

export default function CoursesPage() {
  const { user } = useAuth();
  const canManage = isWorkspaceAdmin(user);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({ name: '', subjects: '', durationWeeks: '', fee: '' });
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await api.get('/courses');
    setCourses(res.data.courses || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load courses'));
  }, []);

  async function createCourse(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/courses', form);
      setForm({ name: '', subjects: '', durationWeeks: '', fee: '' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save course');
      return false;
    }
  }

  async function saveCourse(values) {
    await api.patch(`/courses/${editing.id}`, {
      ...values,
      durationWeeks: Number(values.durationWeeks || 0),
      fee: Number(values.fee || 0),
    });
    setEditing(null);
    toastSuccess('Course updated');
    await load();
  }

  async function deleteCourse() {
    setBusy(true);
    try {
      await api.delete(`/courses/${deleting.id}`);
      setCourses((prev) => prev.filter((c) => c.id !== deleting.id));
      toastSuccess('Course deleted');
    } catch (err) {
      toastError(getApiErrorMessage(err, 'Could not delete course'));
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  return (
    <div>
      <PageHeader title="Courses" subtitle="What you teach, with subjects, length and fee." />
      {error ? <p className="alert alert-error mt-2">{error}</p> : null}
      <AddDialog label="Add course" submitLabel="Add course" error={error} onSubmit={createCourse}>
        <FormField label="Course name *">
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="Subjects">
          <input
            value={form.subjects}
            onChange={(e) => setForm({ ...form, subjects: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="Duration (weeks)">
          <input
            type="number"
            min="0"
            step="1"
            value={form.durationWeeks}
            onChange={(e) => setForm({ ...form, durationWeeks: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="Fee (₹)">
          <input
            type="number"
            min="0"
            step="any"
            value={form.fee}
            onChange={(e) => setForm({ ...form, fee: e.target.value })}
            className="input"
          />
        </FormField>
      </AddDialog>
      {!courses.length ? (
        <div className="mt-4">
          <EmptyState title="No courses" description="Create the first course for this centre." />
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 lg:grid-cols-2">
          {courses.map((course) => (
            <li key={course.id} className="flex items-center justify-between gap-3 list-row text-sm">
              <div className="min-w-0">
                <div className="break-words text-base font-semibold text-slate-900">
                  {course.name}
                  {course.status === 'inactive' ? (
                    <span className="badge badge-neutral ml-2">Inactive</span>
                  ) : null}
                </div>
                <div className="break-words text-slate-500">
                  {(course.subjects || []).join(', ') || 'No subjects'} · {course.durationWeeks || 0} weeks ·
                  fee {course.fee}
                </div>
              </div>
              {canManage ? (
                <div className="flex shrink-0 gap-1">
                  <IconButton label={`Edit ${course.name}`} onClick={() => setEditing(course)}>
                    <PencilIcon className="h-4 w-4" />
                  </IconButton>
                  <IconButton
                    label={`Delete ${course.name}`}
                    tone="danger"
                    onClick={() => setDeleting(course)}
                  >
                    <TrashIcon className="h-4 w-4" />
                  </IconButton>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <EditDialog
        open={Boolean(editing)}
        title="Edit course"
        fields={COURSE_FIELDS}
        initial={editing ? { ...editing, subjects: (editing.subjects || []).join(', ') } : null}
        onSave={saveCourse}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete course?"
        message={`“${deleting?.name || ''}” will be deleted permanently. To keep it but stop using it, edit it and choose Inactive.`}
        busy={busy}
        onClose={() => setDeleting(null)}
        onConfirm={deleteCourse}
      />
    </div>
  );
}
