import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { DoneMessage, PublicLayout } from '../components/AuthLayout';

function apiBase() {
  const configured = import.meta.env.VITE_API_URL;
  if (configured) return String(configured).replace(/\/$/, '');
  return '/api';
}

export default function PublicAttendanceCheckIn() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState('');

  useEffect(() => {
    if (!token) {
      setError('Missing check-in token. Ask staff to show today’s QR.');
      return;
    }
    setError('');
    axios
      .get(`${apiBase()}/public/attendance/check-in`, { params: { token } })
      .then((res) => {
        setPreview(res.data);
        if (res.data?.mode === 'student' && res.data.students?.[0]?._id) {
          setPicked(res.data.students[0]._id || res.data.students[0].id);
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Check-in link invalid or expired'));
  }, [token]);

  const students = useMemo(() => {
    const list = preview?.students || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) =>
      String(s.name || '')
        .toLowerCase()
        .includes(q)
    );
  }, [preview, search]);

  async function submit() {
    const studentId =
      picked || (preview?.mode === 'student' ? preview.students?.[0]?._id || preview.students?.[0]?.id : '');
    if (!studentId) {
      setError('Pick a student');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await axios.post(`${apiBase()}/public/attendance/check-in`, {
        token,
        studentId,
      });
      setDone(res.data?.message || 'Marked present');
    } catch (err) {
      setError(err.response?.data?.message || 'Check-in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout
      eyebrow="Attendance check-in"
      icon="check"
      title={preview?.tenant?.name || 'Class check-in'}
      subtitle={preview?.date ? `Date: ${preview.date}` : null}
    >
      {error ? <div className="alert alert-error mb-4">{error}</div> : null}
      {done ? (
        <DoneMessage title={done} />
      ) : (
        <>
          {preview?.mode === 'day' ? (
            <div className="mt-4 space-y-3">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your name"
                aria-label="Search your name"
                className="input w-full"
              />
              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200">
                {students.map((s) => {
                  const id = s._id || s.id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPicked(id)}
                      className={`flex w-full items-center justify-between border-b border-slate-100 px-4 py-3 text-left last:border-b-0 text-sm ${
                        picked === id ? 'bg-brand-50 text-brand-900' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-medium">{s.name}</span>
                      <span className="text-xs text-slate-400">{s.batch || s.grade || ''}</span>
                    </button>
                  );
                })}
                {students.length === 0 ? (
                  <p className="px-3 py-4 text-sm text-slate-500">No matching students.</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {preview ? (
            <button
              type="button"
              disabled={busy || !preview}
              onClick={submit}
              className="btn btn-primary mt-4 w-full"
            >
              {busy ? 'Marking…' : 'Mark me present'}
            </button>
          ) : null}
        </>
      )}
    </PublicLayout>
  );
}
