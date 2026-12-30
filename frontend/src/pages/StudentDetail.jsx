import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api';
import Avatar from '../components/Avatar';
import StatusBadge from '../components/StatusBadge';
import { NavIcon } from '../components/icons';

export default function StudentDetail() {
  const { id } = useParams();
  const [student, setStudent] = useState(null);
  const [payments, setPayments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [family, setFamily] = useState(null);

  function load() {
    api.get(`/students/${id}`).then((res) => setStudent(res.data));
    api.get('/payments', { params: { student: id } }).then((res) => setPayments(res.data));
    api.get('/attendance', { params: { student: id } }).then((res) => setAttendance(res.data.slice(0, 30)));
    api.get('/tasks', { params: { student: id } }).then((res) => setTasks(res.data));
    api
      .get(`/students/${id}/family`)
      .then((res) => setFamily(res.data))
      .catch(() => setFamily(null));
  }

  useEffect(load, [id]);

  async function runAnalysis() {
    setAnalyzing(true);
    setAnalysisError('');
    try {
      const res = await api.get(`/analysis/${id}`);
      setAnalysis(res.data);
    } catch (err) {
      setAnalysisError(err.response?.data?.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  }

  if (!student) return <div className="text-sm text-slate-500">Loading...</div>;

  const counted = attendance.filter((a) => a.status !== 'holiday');
  const present = counted.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attendanceRate = counted.length ? Math.round((present / counted.length) * 100) : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to="/app/students" className="link-action inline-flex items-center gap-1.5">
          <NavIcon name="back" className="h-4 w-4" />
          Back to students
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={student.name} className="h-14 w-14 text-lg" />
            <div className="min-w-0">
              <h1 className="page-title flex flex-wrap items-center gap-3">
                {student.name}
                <StatusBadge status={student.status} />
              </h1>
              <p className="text-sm text-slate-500">
                {student.grade || 'No grade set'}
                {student.batch ? ` · Batch: ${student.batch}` : ''} ·{' '}
                {(student.subjects || []).join(', ') || 'No subjects set'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={async () => {
                const res = await api.get(`/students/${id}/certificate`, { responseType: 'blob' });
                const url = URL.createObjectURL(res.data);
                window.open(url, '_blank', 'noopener');
                setTimeout(() => URL.revokeObjectURL(url), 60_000);
              }}
              className="btn btn-secondary"
            >
              Certificate PDF
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await api.get(`/students/${id}/id-card`, { responseType: 'blob' });
                const url = URL.createObjectURL(res.data);
                window.open(url, '_blank', 'noopener');
                setTimeout(() => URL.revokeObjectURL(url), 60_000);
              }}
              className="btn btn-secondary"
            >
              ID card PDF
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <InfoCard title="Contact">
          <p>
            Student: {student.email || '-'} / {student.phone || '-'}
          </p>
          <p>Parent: {student.parentName || '-'}</p>
          <p>
            {student.parentEmail || '-'} / {student.parentPhone || '-'}
          </p>
        </InfoCard>
        <InfoCard title="Fees">
          <p>Monthly fee: ₹{Number(student.monthlyFee || 0).toLocaleString('en-IN')}</p>
        </InfoCard>
        <InfoCard title="Attendance (last 30 records)">
          <p>{attendanceRate !== null ? `${attendanceRate}% present` : 'No records yet'}</p>
        </InfoCard>
      </div>

      {family && (family.students || []).length > 1 ? (
        <section className="card p-5">
          <h2 className="section-title mb-2">Family / siblings · {family.label}</h2>
          <p className="mb-2 text-xs text-slate-500">
            Shared parent contact · unpaid family total: ₹
            {Number(family.unpaidTotal || 0).toLocaleString('en-IN')}
          </p>
          <ul className="space-y-1 text-sm text-slate-700">
            {(family.students || []).map((s) => (
              <li key={s._id} className="flex justify-between border-b border-slate-50 py-1">
                <Link to={`/app/students/${s._id}`} className="font-medium text-brand-700 hover:underline">
                  {s.name}
                </Link>
                <span className="text-xs text-slate-500">
                  {s.batch || s.grade || '—'} · fee {s.monthlyFee ?? '—'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="section-title">AI progress analysis</h2>
          <button onClick={runAnalysis} disabled={analyzing} className="btn btn-primary btn-sm">
            {analyzing ? 'Analyzing...' : 'Run analysis'}
          </button>
        </div>
        {analysisError && <p className="alert alert-error">{analysisError}</p>}
        {analysis && (
          <div className="text-sm text-slate-700">
            {!analysis.aiGenerated && (
              <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-amber-700">{analysis.analysis}</p>
            )}
            {analysis.aiGenerated && <pre className="whitespace-pre-wrap font-sans">{analysis.analysis}</pre>}
          </div>
        )}
        {!analysis && !analysisError && (
          <p className="text-sm text-slate-500">
            Run analysis to get an AI-generated progress summary and suggestions.
          </p>
        )}
      </section>

      <section className="card overflow-x-auto">
        <h2 className="section-title p-5 pb-3">Payment history</h2>
        <table className="w-full text-sm">
          <thead className="table-head">
            <tr>
              <th className="px-4">Period</th>
              <th className="px-4">Amount</th>
              <th className="px-4">Status</th>
              <th className="px-4">Due</th>
              <th className="px-4">Paid</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p._id} className="border-t border-slate-100">
                <td className="px-4">
                  {p.month}/{p.year}
                </td>
                <td className="px-4">₹{Number(p.amount || 0).toLocaleString('en-IN')}</td>
                <td className="px-4">
                  <StatusBadge status={p.status} />
                </td>
                <td className="px-4">{new Date(p.dueDate).toLocaleDateString()}</td>
                <td className="px-4">{p.paidDate ? new Date(p.paidDate).toLocaleDateString() : '-'}</td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr>
                <td colSpan={5} className="empty-row">
                  No payment records yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="card p-5">
        <h2 className="section-title mb-3">Tasks</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {tasks.map((t) => (
            <li
              key={t._id}
              className="flex items-center justify-between border-t border-slate-100 pt-2 first:border-t-0 first:pt-0"
            >
              <span>{t.title}</span>
              <StatusBadge status={t.status} />
            </li>
          ))}
          {tasks.length === 0 && <p className="text-slate-500">No tasks yet.</p>}
        </ul>
      </section>
    </div>
  );
}

function InfoCard({ title, children }) {
  return (
    <div className="card p-5">
      <h3 className="section-title mb-2">{title}</h3>
      <div className="space-y-1 break-words text-sm text-slate-700">{children}</div>
    </div>
  );
}
