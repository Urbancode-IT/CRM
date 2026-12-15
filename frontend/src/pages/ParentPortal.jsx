import { useEffect, useState } from 'react';
import api from '../services/api';
import BrandMark from '../components/BrandMark';
import PwaInstallPrompt from '../components/PwaInstallPrompt';
import { BRAND_NAME } from '../constants/brand';
import { formatMoney, formatDate } from '../utils/format';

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
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-brand-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center gap-2">
          <BrandMark className="h-9 w-9" />
          <div>
            <p className="font-display text-xl font-semibold">{BRAND_NAME}</p>
            <p className="text-xs text-slate-500">Parent portal</p>
          </div>
        </div>

        {error && <div className="mb-4 rounded-md bg-[#fdeaea] px-3 py-2 text-sm text-[#d03b3b]">{error}</div>}
        {message && <div className="mb-4 rounded-md bg-[#eaf7ea] px-3 py-2 text-sm text-[#0ca30c]">{message}</div>}

        {!token && step === 'request' && (
          <form onSubmit={requestCode} className="rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
            <h1 className="text-lg font-semibold">View your child’s fees & attendance</h1>
            <p className="mt-1 text-sm text-slate-500">
              Use the parent email or phone saved on the student profile at your centre.
            </p>
            <div className="mt-4 grid gap-3">
              <label className="block text-xs font-semibold text-slate-600">
                Parent email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-md border border-brand-200 px-3 py-2 text-sm"
                  placeholder="parent@email.com"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-600">
                Parent phone <span className="font-normal text-slate-400">(optional)</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-md border border-brand-200 px-3 py-2 text-sm"
                  placeholder="+91…"
                />
              </label>
              <button
                type="submit"
                disabled={submitting || (!email && !phone)}
                className="rounded-md bg-brand-600 px-3 py-2 text-sm text-white disabled:opacity-60"
              >
                {submitting ? 'Sending…' : 'Send access code'}
              </button>
            </div>
          </form>
        )}

        {!token && step === 'verify' && (
          <form onSubmit={verify} className="rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
            <h1 className="text-lg font-semibold">Enter code</h1>
            <p className="mt-1 text-sm text-slate-500">We sent a 6-digit code to your email or phone.</p>
            <label className="mt-4 block text-xs font-semibold text-slate-600">
              Access code
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-1 w-full rounded-md border border-brand-200 px-3 py-2 text-sm tracking-widest"
                placeholder="123456"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="mt-3 w-full rounded-md bg-brand-600 px-3 py-2 text-sm text-white disabled:opacity-60"
            >
              {submitting ? 'Opening…' : 'Open portal'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={requestCode}
              className="mt-2 w-full text-sm text-slate-500 underline"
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
              className="mt-2 w-full text-sm text-slate-400"
            >
              Change email / phone
            </button>
          </form>
        )}

        {token && data && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-lg font-semibold">Your children</h1>
                <p className="text-xs text-slate-500">{centreName}</p>
              </div>
              <button type="button" onClick={logout} className="text-sm text-slate-500 underline">
                Sign out
              </button>
            </div>

            {unpaid.length > 0 ? (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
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
                  <a
                    href={data.feeCollection.familyUpiUrl}
                    className="inline-flex rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Open UPI pay
                  </a>
                ) : null}
              </div>
            ) : null}

            {(data.students || []).map((s) => (
              <div key={s._id} className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-slate-500">
                  {s.grade || '—'} · {s.batch || '—'} · fee {formatMoney(s.monthlyFee)}
                </p>
              </div>
            ))}
            {(data.announcements || []).length > 0 ? (
              <section className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-semibold">Announcements</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {data.announcements.map((a) => (
                    <li key={a.id} className="border-b border-slate-50 pb-2">
                      <p className="font-medium">{a.title}</p>
                      <p className="whitespace-pre-wrap text-slate-600">{a.body}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.onlineClasses || []).length > 0 ? (
              <section className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-semibold">Online classes</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {data.onlineClasses.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 border-b border-slate-50 py-1">
                      <div>
                        <p className="font-medium">{c.title}</p>
                        <p className="text-xs text-slate-500">
                          {c.batch || 'All'} · {c.schedule || '—'}
                        </p>
                      </div>
                      <a
                        href={c.link}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md bg-slate-900 px-2 py-1 text-xs text-white"
                      >
                        Join
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.homework || []).length > 0 ? (
              <section className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-semibold">Homework</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {data.homework.map((h) => (
                    <li key={h.id} className="border-b border-slate-50 pb-2">
                      <p className="font-medium">{h.title}</p>
                      <p className="whitespace-pre-wrap text-slate-600">{h.body}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {h.batch || 'All'} · due {h.dueDate || '—'}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.timetable || []).length > 0 ? (
              <section className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-semibold">Timetable</h2>
                <ul className="mt-2 space-y-1 text-sm">
                  {data.timetable.map((s) => (
                    <li key={s.id} className="flex justify-between border-b border-slate-50 py-1">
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
              <section className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-semibold">Progress notes</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {data.progressNotes.map((n) => (
                    <li key={n.id} className="border-b border-slate-50 pb-2">
                      <p className="font-medium">{n.studentName}</p>
                      <p className="whitespace-pre-wrap text-slate-600">{n.body}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        {n.createdBy} · {n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {(data.transportRoutes || []).length > 0 ? (
              <section className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
                <h2 className="text-sm font-semibold">Transport</h2>
                <ul className="mt-2 space-y-1 text-sm">
                  {data.transportRoutes.map((r) => (
                    <li key={r.id} className="border-b border-slate-50 py-1">
                      <p className="font-medium">{r.name}</p>
                      <p className="text-xs text-slate-500">
                        {r.driverName || '—'} · {r.driverPhone || '—'} · ₹
                        {Number(r.fee || 0).toLocaleString('en-IN')}/mo
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold">Recent payments</h2>
              {(data.payments || []).length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No payment records yet.</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {(data.payments || []).slice(0, 12).map((p) => (
                    <li key={p._id} className="flex justify-between border-b border-slate-50 py-1">
                      <span>
                        {p.month}/{p.year} · {p.status}
                      </span>
                      <span>{formatMoney(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-xl border border-brand-100 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold">Last 30 days attendance</h2>
              {(data.attendance || []).length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No attendance marked yet.</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {(data.attendance || []).slice(0, 20).map((a) => (
                    <li key={a._id} className="flex justify-between border-b border-slate-50 py-1">
                      <span>{formatDate(a.date)}</span>
                      <span className="capitalize">{a.status}</span>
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
