import { useEffect, useState } from 'react';
import api from '../services/api';
import EmptyState from '../components/EmptyState';

export default function CoursesPage() {
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({ name: '', subjects: '', durationWeeks: '', fee: '' });
  const [error, setError] = useState('');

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
    }
  }

  return (
    <div>
      <h1 className="text-xl font-semibold">Courses</h1>
      {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
      <form onSubmit={createCourse} className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-4">
        <input
          required
          placeholder="Course name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <input
          placeholder="Subjects"
          value={form.subjects}
          onChange={(e) => setForm({ ...form, subjects: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <input
          placeholder="Duration weeks"
          value={form.durationWeeks}
          onChange={(e) => setForm({ ...form, durationWeeks: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <input
          placeholder="Fee"
          value={form.fee}
          onChange={(e) => setForm({ ...form, fee: e.target.value })}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white md:col-span-4">
          Add course
        </button>
      </form>
      {!courses.length ? (
        <div className="mt-4">
          <EmptyState title="No courses" description="Create the first course for this centre." />
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {courses.map((course) => (
            <li key={course.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <div className="font-medium">{course.name}</div>
              <div className="text-slate-500">
                {(course.subjects || []).join(', ') || 'No subjects'} · {course.durationWeeks || 0} weeks · fee {course.fee}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
