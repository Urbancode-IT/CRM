import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';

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
    return list.filter((s) => String(s.name || '').toLowerCase().includes(q));
  }, [preview, search]);

  async function submit() {
    const studentId = picked || (preview?.mode === 'student' ? preview.students?.[0]?._id || preview.students?.[0]?.id : '');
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
    <div className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Attendance check-in</p>
        <h1 className="mt-1 font-display text-xl font-semibold text-slate-900">
          {preview?.tenant?.name || 'Class check-in'}
        </h1>
        {preview?.date ? <p className="mt-1 text-sm text-slate-500">Date: {preview.date}</p> : null}

        {error ? <div className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}
        {done ? (
          <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{done}</div>
        ) : (
          <>
            {preview?.mode === 'day' ? (
              <div className="mt-4 space-y-3">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search your name"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-100">
                  {students.map((s) => {
                    const id = s._id || s.id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPicked(id)}
                        className={`flex w-full items-center justify-between border-b border-slate-50 px-3 py-2 text-left text-sm ${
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
                className="mt-4 w-full rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy ? 'Marking…' : 'Mark me present'}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
