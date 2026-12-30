import { useEffect, useState } from 'react';
import api from '../services/api';
import BrandMark from '../components/BrandMark';
import PwaInstallPrompt from '../components/PwaInstallPrompt';
import { BRAND_NAME } from '../constants/brand';
import { formatMoney, formatDate } from '../utils/format';
import { NameCell } from '../components/Avatar';
import StatusBadge from '../components/StatusBadge';

export default function ParentPortal() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('request');
  const [token, setToken] = useState(() => localStorage.getItem('tusion_parent_token') || '');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function requestCode(e) {
    e?.preventDefault?.();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/parent/request', { email, phone });
      setMessage(res.data.message || 'Code sent');
      setStep('verify');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send code');
    } finally {
      setSubmitting(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/parent/verify', { email, phone, code });
      localStorage.setItem('tusion_parent_token', res.data.token);
      setToken(res.data.token);
      setMessage('');
      setStep('done');
      await loadDashboard(res.data.token);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid code');
    } finally {
      setSubmitting(false);
    }
  }

  async function loadDashboard(activeToken = token) {
    const res = await api.get('/parent/dashboard', {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    setData(res.data);
  }

  function logout() {
    localStorage.removeItem('tusion_parent_token');
    setToken('');
    setData(null);
    setStep('request');
    setMessage('');
    setCode('');
  }

  useEffect(() => {
    if (!token || data) return undefined;
    let cancelled = false;
    loadDashboard(token).catch((err) => {
      if (cancelled) return;
      setError(err.response?.data?.message || 'Session expired');
      logout();
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const centreName = data?.tenant?.name || data?.workspaceName || BRAND_NAME;
  const unpaid = (data?.payments || []).filter((p) => p.status === 'pending' || p.status === 'overdue');

  return (
    <div className="app-surface min-h-dvh bg-brand-50 px-4 py-6 text-slate-800 sm:py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center gap-3">
          <BrandMark className="h-9 w-9" />
          <div>
            <p className="font-display text-xl font-bold text-slate-900">{BRAND_NAME}</p>
            <p className="text-xs text-slate-500">Parent portal</p>
          </div>
        </div>

        {error && <div className="alert alert-error mb-4">{error}</div>}
        {message && <div className="alert alert-success mb-4">{message}</div>}

        {!token && step === 'request' && (
          <form onSubmit={requestCode} className="card rounded-3xl p-6 sm:p-8">
            <h1 className="page-title">View your child’s fees & attendance</h1>
            <p className="mt-1 text-sm text-slate-500">
              Use the parent email or phone saved on the student profile at your centre.
            </p>
            <div className="mt-4 grid gap-3">
              <label className="field-label mb-0">
                Parent email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input mt-1 w-full"
                  placeholder="parent@email.com"
                />
              </label>
              <label className="field-label mb-0">
                Parent phone <span className="font-normal text-slate-400">(optional)</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input mt-1 w-full"
                  placeholder="+91…"
                />
              </label>
              <button type="submit" disabled={submitting || (!email && !phone)} className="btn btn-primary">
                {submitting ? 'Sending…' : 'Send access code'}
              </button>
            </div>
          </form>
        )}

        {!token && step === 'verify' && (
          <form onSubmit={verify} className="card rounded-3xl p-6 sm:p-8">
            <h1 className="page-title">Enter code</h1>
            <p className="mt-1 text-sm text-slate-500">We sent a 6-digit code to your email or phone.</p>
            <label className="field-label mt-4">
              Access code
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="input mt-1 w-full tracking-widest"
                placeholder="123456"
              />
            </label>
            <button type="submit" disabled={submitting} className="btn btn-primary mt-3 w-full">
              {submitting ? 'Opening…' : 'Open portal'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={requestCode}
              className="btn btn-ghost mt-2 w-full"
            >
              Resend code
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('request');
                setCode('');
                setMessage('');
              }}
              className="btn btn-ghost w-full"
            >
              Change email / phone
            </button>
          </form>
        )}

        {token && data && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="page-title">Your children</h1>
                <p className="text-xs text-slate-500">{centreName}</p>
              </div>
              <button type="button" onClick={logout} className="link-action">
                Sign out
              </button>
            </div>

            {unpaid.length > 0 ? (
              <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
                <p>
                  Family dues: {unpaid.length} unpaid record{unpaid.length === 1 ? '' : 's'}
                  {data.feeCollection?.unpaidTotal
                    ? ` · ₹${Number(data.feeCollection.unpaidTotal).toLocaleString('en-IN')}`
                    : ''}
                  .
                </p>
                {data.feeCollection?.upiId ? (
                  <p className="text-xs">
                    Pay via UPI: <span className="font-semibold">{data.feeCollection.upiId}</span>
                    {data.feeCollection.payeeName ? ` (${data.feeCollection.payeeName})` : ''}
                  </p>
                ) : (
                  <p className="text-xs">Contact {centreName} to pay offline / via UPI.</p>
                )}
                {data.feeCollection?.familyUpiUrl ? (
                  <a href={data.feeCollection.familyUpiUrl} className="btn btn-primary btn-sm">
                    Open UPI pay
                  </a>
                ) : null}
              </div>
            ) : null}

            {(data.students || []).map((s) => (
              <div key={s._id} className="card p-5 sm:p-6">
                <NameCell
                  name={s.name}
                  sub={
                    <>
                      {s.grade || '—'} · {s.batch || '—'} · fee {formatMoney(s.monthlyFee)}
                    </>
                  }
                />
              </div>
            ))}
            {(data.announcements || []).length > 0 ? (
              <section className="card p-5 sm:p-6">
                <h2 className="section-title">Announcements</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {data.announcements.map((a) => (
                    <li key={a.id} className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                      <p className="font-semibold text-slate-900">{a.title}</p>
                      <p className="whitespace-pre-wrap text-slate-600">{a.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.onlineClasses || []).length > 0 ? (
              <section className="card p-5 sm:p-6">
                <h2 className="section-title">Online classes</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {data.onlineClasses.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between gap-2 border-b border-slate-100 py-2.5 last:border-b-0"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{c.title}</p>
                        <p className="text-xs text-slate-500">
                          {c.batch || 'All'} · {c.schedule || '—'}
                        </p>
                      </div>
                      <a href={c.link} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                        Join
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.homework || []).length > 0 ? (
              <section className="card p-5 sm:p-6">
                <h2 className="section-title">Homework</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {data.homework.map((h) => (
                    <li key={h.id} className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                      <p className="font-semibold text-slate-900">{h.title}</p>
                      <p className="whitespace-pre-wrap text-slate-600">{h.body}</p>
                      <p className="mt-1 text-[13px] text-slate-500">
                        {h.batch || 'All'} · due {h.dueDate || '—'}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.timetable || []).length > 0 ? (
              <section className="card p-5 sm:p-6">
                <h2 className="section-title">Timetable</h2>
                <ul className="mt-2 text-sm">
                  {data.timetable.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 last:border-b-0"
                    >
                      <span>
                        {s.day} {s.startTime} · {s.title}
                      </span>
                      <span className="text-xs text-slate-500">{s.batch || s.room || ''}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.progressNotes || []).length > 0 ? (
              <section className="card p-5 sm:p-6">
                <h2 className="section-title">Progress notes</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {data.progressNotes.map((n) => (
                    <li key={n.id} className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                      <p className="font-semibold text-slate-900">{n.studentName}</p>
                      <p className="whitespace-pre-wrap text-slate-600">{n.body}</p>
                      <p className="mt-1 text-[13px] text-slate-500">
                        {n.createdBy} · {n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.transportRoutes || []).length > 0 ? (
              <section className="card p-5 sm:p-6">
                <h2 className="section-title">Transport</h2>
                <ul className="mt-2 text-sm">
                  {data.transportRoutes.map((r) => (
                    <li key={r.id} className="border-b border-slate-100 py-2.5 last:border-b-0">
                      <p className="font-semibold text-slate-900">{r.name}</p>
                      <p className="text-xs text-slate-500">
                        {r.driverName || '—'} · {r.driverPhone || '—'} · ₹
                        {Number(r.fee || 0).toLocaleString('en-IN')}/mo
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Recent payments</h2>
              {(data.payments || []).length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No payment records yet.</p>
              ) : (
                <ul className="mt-2 text-sm">
                  {(data.payments || []).slice(0, 12).map((p) => (
                    <li
                      key={p._id}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 last:border-b-0"
                    >
                      <span>
                        {p.month}/{p.year}
                      </span>
                      <span className="flex items-center gap-3">
                        <StatusBadge status={p.status} />
                        <span className="font-semibold text-slate-900">{formatMoney(p.amount)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Last 30 days attendance</h2>
              {(data.attendance || []).length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No attendance marked yet.</p>
              ) : (
                <ul className="mt-2 text-sm">
                  {(data.attendance || []).slice(0, 20).map((a) => (
                    <li
                      key={a._id}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 py-2.5 last:border-b-0"
                    >
                      <span>{formatDate(a.date)}</span>
                      <StatusBadge status={a.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
      <PwaInstallPrompt />
    </div>
  );
}
