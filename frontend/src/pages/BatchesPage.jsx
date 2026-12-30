import { useEffect, useState } from 'react';
import api from '../services/api';
import ConfirmDialog from '../components/ConfirmDialog';
import { toastError, toastSuccess } from '../utils/toast';
import PageHeader from '../components/PageHeader';
import AddDialog, { FormField } from '../components/AddDialog';
import { IconButton, TrashIcon } from '../components/icons';

const DAYS = [
  { id: 'mon', label: 'Mon' },
  { id: 'tue', label: 'Tue' },
  { id: 'wed', label: 'Wed' },
  { id: 'thu', label: 'Thu' },
  { id: 'fri', label: 'Fri' },
  { id: 'sat', label: 'Sat' },
  { id: 'sun', label: 'Sun' },
];

const emptyForm = {
  name: '',
  grade: '',
  subjects: '',
  capacity: 30,
  instructor: '',
  day: 'mon',
  startTime: '17:00',
  endTime: '18:00',
  subject: '',
};

export default function BatchesPage() {
  const [batches, setBatches] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    const [b, t, i] = await Promise.all([
      api.get('/batches'),
      api.get('/batches/timetable'),
      api.get('/instructors', { params: { status: 'active' } }),
    ]);
    setBatches(b.data.batches || []);
    setTimetable(t.data.timetable || []);
    setInstructors(i.data.instructors || []);
  }

  useEffect(() => {
    load().catch((err) => toastError(err.response?.data?.message || 'Failed to load batches'));
  }, []);

  async function createBatch(e) {
    e.preventDefault();
    try {
      await api.post('/batches', {
        name: form.name,
        grade: form.grade,
        capacity: Number(form.capacity) || 30,
        instructor: form.instructor || null,
        subjects: form.subjects
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        schedule: [
          {
            day: form.day,
            startTime: form.startTime,
            endTime: form.endTime,
            subject: form.subject || form.name,
          },
        ],
      });
      setForm(emptyForm);
      toastSuccess('Batch created');
      await load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Could not create batch');
      return false;
    }
  }

  async function assignInstructor(batchId, instructorId) {
    try {
      await api.patch(`/batches/${batchId}`, { instructor: instructorId || null });
      toastSuccess('Instructor assigned');
      await load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Could not assign instructor');
    }
  }

  async function confirmRemoveBatch() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/batches/${confirmDelete._id}`);
      toastSuccess('Batch deleted');
      setConfirmDelete(null);
      await load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={<>Batches & timetable</>}
        subtitle="Class slots by day — assign students later from student profile."
      />

      <AddDialog label="Add batch" submitLabel="Add batch" onSubmit={createBatch}>
        <FormField label="Batch name *">
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="Grade">
          <input
            value={form.grade}
            onChange={(e) => setForm({ ...form, grade: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="Subjects (comma separated)">
          <input
            value={form.subjects}
            onChange={(e) => setForm({ ...form, subjects: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="Instructor">
          <select
            value={form.instructor}
            onChange={(e) => setForm({ ...form, instructor: e.target.value })}
            className="input"
          >
            <option value="">No instructor</option>
            {instructors.map((i) => (
              <option key={i._id} value={i._id}>
                {i.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Day">
          <select
            value={form.day}
            onChange={(e) => setForm({ ...form, day: e.target.value })}
            className="input"
          >
            {DAYS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Start time">
          <input
            type="time"
            value={form.startTime}
            onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            className="input"
          />
        </FormField>
        <FormField label="End time">
          <input
            type="time"
            value={form.endTime}
            onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            className="input"
          />
        </FormField>
      </AddDialog>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="section-title border-b border-slate-100 px-5 py-4">Batches</div>
          <ul className="divide-y divide-slate-100">
            {batches.map((b) => (
              <li key={b._id} className="flex items-start justify-between gap-3 px-5 py-4 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold text-slate-900">{b.name}</p>
                  <p className="text-xs text-slate-500">
                    {b.grade || '—'} · {b.studentCount || 0} students · cap {b.capacity}
                  </p>
                  <p className="mt-1 text-[13px] text-slate-500">
                    {(b.schedule || []).map((s) => `${s.day} ${s.startTime}-${s.endTime}`).join(' · ') ||
                      'No slots'}
                  </p>
                  <select
                    value={b.instructor?._id || b.instructor || ''}
                    onChange={(e) => assignInstructor(b._id, e.target.value)}
                    className="input input-sm mt-2 w-full max-w-xs"
                  >
                    <option value="">No instructor</option>
                    {instructors.map((i) => (
                      <option key={i._id} value={i._id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
                <IconButton label="Delete" tone="danger" onClick={() => setConfirmDelete(b)}>
                  <TrashIcon />
                </IconButton>
              </li>
            ))}
            {batches.length === 0 && (
              <li className="empty-row">No batches yet. Use Add batch to create the first one.</li>
            )}
          </ul>
        </section>

        <section className="card overflow-hidden">
          <div className="section-title border-b border-slate-100 px-5 py-4">Weekly timetable</div>
          <div className="space-y-3 p-4">
            {timetable.map((day) => (
              <div key={day.day} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-3">
                <p className="pt-2 text-sm font-semibold capitalize text-slate-700">{day.day}</p>
                {day.slots.length === 0 ? (
                  <p className="pt-2 text-sm text-slate-400">No classes</p>
                ) : (
                  <ul className="space-y-1.5">
                    {day.slots.map((s, i) => (
                      <li
                        key={`${day.day}-${i}`}
                        className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-slate-700"
                      >
                        {s.startTime}–{s.endTime} · {s.batchName}
                        {s.subject ? ` · ${s.subject}` : ''}
                        {s.instructorName ? ` · ${s.instructorName}` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete batch"
        message={`Delete “${confirmDelete?.name || 'this batch'}”? Students will be unassigned from it.`}
        confirmLabel="Delete"
        busy={deleting}
        onClose={() => {
          if (!deleting) setConfirmDelete(null);
        }}
        onConfirm={confirmRemoveBatch}
      />
    </div>
  );
}
