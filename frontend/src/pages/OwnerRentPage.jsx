import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import BrandMark from '../components/BrandMark';
import { BRAND_NAME, BRAND_COLOR } from '../constants/brand';
import { formatMoney, formatDate } from '../utils/format';

const VAULT_TOKEN_KEY = 'owner_vault_token';

const NAV = [
  { id: 'rent', label: 'App rent' },
  { id: 'overview', label: 'Overview' },
  { id: 'centres', label: 'Centres' },
  { id: 'accounts', label: 'Accounts given' },
  { id: 'payments', label: 'Plan payments' },
  { id: 'activity', label: 'Activity' },
];

function resolveApiBaseURL() {
  const configured = import.meta.env.VITE_API_URL;
  if (typeof window !== 'undefined') {
    const { hostname, protocol } = window.location;
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
    if (!isLocal && protocol === 'https:') return '/api';
  }
  return configured || 'http://localhost:5001/api';
}

const vaultApi = axios.create({
  baseURL: resolveApiBaseURL(),
  withCredentials: true,
});

vaultApi.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(VAULT_TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

function statusTone(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'active' || s === 'paid') return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  if (s === 'suspended' || s === 'failed' || s === 'cancelled' || s === 'overdue') {
    return 'bg-rose-50 text-rose-700 ring-rose-200';
  }
  if (s === 'trialing' || s === 'pending' || s === 'open' || s === 'due') {
    return 'bg-amber-50 text-amber-800 ring-amber-200';
  }
  return 'bg-slate-100 text-slate-600 ring-slate-200';
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-xl font-semibold text-slate-900">{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
    </div>
  );
}

function Pill({ children, status }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusTone(status)}`}>
      {children}
    </span>
  );
}

export default function OwnerRentPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [unlocked, setUnlocked] = useState(() => Boolean(sessionStorage.getItem(VAULT_TOKEN_KEY)));
  const [unlocking, setUnlocking] = useState(false);
  const [tab, setTab] = useState('rent');
  const [menuOpen, setMenuOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [busyId, setBusyId] = useState('');
  const [rentEdit, setRentEdit] = useState(null);
  const [rentSaving, setRentSaving] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await vaultApi.get('/owner-vault/overview');
      setData(res.data);
      setUnlocked(true);
    } catch (err) {
      sessionStorage.removeItem(VAULT_TOKEN_KEY);
      setUnlocked(false);
      setData(null);
      setError(err.response?.data?.message || 'Session expired — login again');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (unlocked) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUnlock(e) {
    e.preventDefault();
    setUnlocking(true);
    setError('');
    try {
      const res = await vaultApi.post('/owner-vault/unlock', { email, password });
      sessionStorage.setItem(VAULT_TOKEN_KEY, res.data.token);
      setPassword('');
      setUnlocked(true);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Wrong email or password');
    } finally {
      setUnlocking(false);
    }
  }

  function lockVault() {
    sessionStorage.removeItem(VAULT_TOKEN_KEY);
    setUnlocked(false);
    setData(null);
    setMessage('');
    setError('');
    setTab('rent');
    setMenuOpen(false);
  }

  const tenants = useMemo(() => {
    let list = data?.tenants || [];
    if (tab === 'rent' && statusFilter) {
      list = list.filter((t) => (t.rent?.status || 'free') === statusFilter);
    } else if (tab === 'centres' && statusFilter) {
      list = list.filter((t) => t.status === statusFilter);
    }
    const query = q.trim().toLowerCase();
    if (query) {
      list = list.filter((t) => {
        const hay = [
          t.name,
          t.slug,
          t.owner?.name,
          t.owner?.email,
          t.owner?.mobile,
          t.rent?.notes,
          t.rent?.status,
          t.subscription?.plan?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(query);
      });
    }
    return list;
  }, [data, q, statusFilter, tab]);

  const invoices = useMemo(() => {
    let list = data?.invoices || [];
    const query = q.trim().toLowerCase();
    if (query) {
      list = list.filter((inv) => {
        const hay = [inv.tenant?.name, inv.status, inv.description, String(inv.amount)].filter(Boolean).join(' ').toLowerCase();
        return hay.includes(query);
      });
    }
    if (statusFilter === 'paid' || statusFilter === 'pending') {
      list = list.filter((inv) => String(inv.status).toLowerCase() === statusFilter);
    }
    return list;
  }, [data, q, statusFilter]);

  const accounts = useMemo(() => {
    let list = data?.users || [];
    const query = q.trim().toLowerCase();
    if (query) {
      list = list.filter((u) => {
        const hay = [u.name, u.email, u.mobile, u.instituteName, ...(u.workspaces || []).map((w) => w.tenantName)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(query);
      });
    }
    return list;
  }, [data, q]);

  function openRentEdit(tenant) {
    const rent = tenant.rent || {};
    setRentEdit({
      tenantId: tenant.id,
      tenantName: tenant.name,
      amount: rent.amount || '',
      cycle: rent.cycle || 'monthly',
      startDate: rent.startDate || '',
      nextDueDate: rent.nextDueDate || '',
      status: rent.status || (rent.amount ? 'due' : 'free'),
      notes: rent.notes || '',
    });
    setMessage('');
  }

  async function saveRent(e) {
    e.preventDefault();
    if (!rentEdit) return;
    setRentSaving(true);
    setError('');
    try {
      await vaultApi.put(`/owner-vault/tenants/${rentEdit.tenantId}/rent`, {
        enabled: Number(rentEdit.amount) > 0,
        amount: Number(rentEdit.amount) || 0,
        cycle: rentEdit.cycle,
        startDate: rentEdit.startDate || undefined,
        nextDueDate: rentEdit.nextDueDate || undefined,
        status: rentEdit.status,
        notes: rentEdit.notes,
      });
      setMessage(`Rent saved for ${rentEdit.tenantName}`);
      setRentEdit(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save rent');
    } finally {
      setRentSaving(false);
    }
  }

  async function markRentPaid(tenant) {
    setBusyId(tenant.id);
    setError('');
    try {
      await vaultApi.post(`/owner-vault/tenants/${tenant.id}/rent/payments`, {
        amount: tenant.rent?.amount,
        method: 'upi',
      });
      setMessage(`Rent marked paid · ${tenant.name}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not record rent payment');
    } finally {
      setBusyId('');
    }
  }

  async function setCentreStatus(id, status) {
    setBusyId(id);
    try {
      await vaultApi.patch(`/owner-vault/tenants/${id}`, { status });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update centre');
    } finally {
      setBusyId('');
    }
  }

  const stats = data?.stats || {};
  const rentStats = stats.rent || {};
  const tabTitle = NAV.find((n) => n.id === tab)?.label || 'Dashboard';

  if (!unlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-50 px-4">
        <form onSubmit={handleUnlock} className="w-full max-w-sm rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2.5">
            <BrandMark className="h-9 w-9" />
            <div>
              <div className="font-display text-base font-bold text-slate-900">{BRAND_NAME}</div>
              <div className="text-[11px] text-slate-500">Owner rent login</div>
            </div>
          </div>
          <h1 className="text-xl font-semibold text-slate-900">All-in-one rent dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Unaku mattum. Centres-oda app-la ithu theriyathu — thani email + password.
          </p>
          <label className="mt-5 block text-xs font-medium text-slate-600">
            Email
            <input
              type="email"
              autoFocus
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-brand-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500"
              placeholder="owner@…"
            />
          </label>
          <label className="mt-3 block text-xs font-medium text-slate-600">
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-brand-200 px-3 py-2.5 text-sm outline-none focus:border-brand-500"
            />
          </label>
          {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
          <button
            type="submit"
            disabled={unlocking || !email || !password}
            className="mt-5 w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {unlocking ? 'Checking…' : 'Login'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-brand-50">
      <div
        className={`fixed inset-0 z-40 bg-black/40 transition lg:hidden ${menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={() => setMenuOpen(false)}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col text-slate-200 transition-transform lg:static lg:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ backgroundColor: BRAND_COLOR.sidebar }}
      >
        <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-4">
          <BrandMark className="h-8 w-8" />
          <div className="min-w-0 flex-1">
            <div className="font-display text-base font-bold text-white">{BRAND_NAME}</div>
            <div className="truncate text-[11px]" style={{ color: BRAND_COLOR.sidebarMuted }}>
              Owner · App rent
            </div>
          </div>
          <button type="button" className="rounded p-1 text-white/70 lg:hidden" onClick={() => setMenuOpen(false)}>
            ×
          </button>
        </div>

        <div className="px-4 pb-1 pt-4">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: BRAND_COLOR.sidebarMuted }}>
            Dashboard
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 pb-4 pt-1">
          <div className="flex flex-col gap-0.5">
            {NAV.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setStatusFilter('');
                    setQ('');
                    setMenuOpen(false);
                  }}
                  className={`rounded-xl px-3 py-2 text-left text-sm transition ${
                    active ? 'bg-white/10 font-semibold text-white' : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-white/[0.08] p-3">
          <button
            type="button"
            onClick={lockVault}
            className="w-full rounded-xl px-3 py-2 text-left text-sm transition hover:bg-white/[0.05] hover:text-white"
            style={{ color: BRAND_COLOR.sidebarMuted }}
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-brand-100 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md border border-brand-200 px-2 py-1 text-sm text-slate-900 lg:hidden"
              onClick={() => setMenuOpen(true)}
            >
              Menu
            </button>
            <div className="text-sm font-medium text-slate-900">{BRAND_NAME} · Platform</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-brand-50"
            >
              Refresh
            </button>
            <span className="text-sm font-medium text-slate-900">Owner</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">{tabTitle}</h1>
              <p className="mt-1 text-sm text-slate-500">
                Rent kudutha centres, login accounts, due / paid — unaku mattum. Buyers dashboard-la theriyathu.
              </p>
            </div>

            {(tab === 'rent' || tab === 'centres' || tab === 'payments' || tab === 'accounts') && (
              <div className="flex flex-wrap gap-2">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search…"
                  className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
                />
                {tab !== 'accounts' ? (
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">All status</option>
                    {tab === 'rent' ? (
                      <>
                        <option value="paid">Rent paid</option>
                        <option value="due">Rent due</option>
                        <option value="overdue">Overdue</option>
                        <option value="free">No rent set</option>
                      </>
                    ) : tab === 'centres' ? (
                      <>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </>
                    ) : (
                      <>
                        <option value="paid">Paid</option>
                        <option value="pending">Pending</option>
                      </>
                    )}
                  </select>
                ) : null}
              </div>
            )}

            {error ? <div className="rounded-xl bg-[#fdeaea] px-4 py-3 text-sm text-[#d03b3b]">{error}</div> : null}
            {message ? <div className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div> : null}
            {loading && !data ? <p className="text-sm text-slate-500">Loading…</p> : null}

            {tab === 'overview' && data ? (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Stat label="Rented centres" value={rentStats.rentedCentres || 0} />
                  <Stat label="Expected rent / mo" value={formatMoney(rentStats.monthlyExpected || 0)} />
                  <Stat label="Rent collected (month)" value={formatMoney(rentStats.collectedThisMonth || 0)} />
                  <Stat label="Rent overdue" value={formatMoney(rentStats.overdueAmount || 0)} hint={`${rentStats.overdueCount || 0} overdue`} />
                  <Stat label="Active centres" value={stats.activeTenants || 0} hint={`${stats.tenants || 0} total`} />
                  <Stat label="Accounts given" value={stats.users || 0} hint={`+${stats.newUsersWeek || 0} week`} />
                  <Stat label="Plan revenue" value={formatMoney(stats.revenue || 0)} />
                  <Stat label="Students (all)" value={stats.students || 0} />
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <h2 className="text-sm font-semibold text-slate-900">Plans in use</h2>
                    <div className="mt-3 space-y-2">
                      {Object.entries(stats.byPlan || {}).map(([name, count]) => (
                        <div key={name} className="flex justify-between text-sm">
                          <span className="text-slate-700">{name}</span>
                          <span className="font-semibold text-slate-900">{count}</span>
                        </div>
                      ))}
                      {!Object.keys(stats.byPlan || {}).length ? <p className="text-sm text-slate-500">No subscriptions yet.</p> : null}
                    </div>
                  </section>
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <h2 className="text-sm font-semibold text-slate-900">Trials ending in 7 days</h2>
                    <div className="mt-3 space-y-2">
                      {(stats.trialsExpiring || []).map((t) => (
                        <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm">
                          <div>
                            <p className="font-medium text-slate-900">{t.name}</p>
                            <p className="text-xs text-slate-500">{t.slug}</p>
                          </div>
                          <span className="text-xs text-amber-700">{formatDate(t.trialEndsAt)}</span>
                        </div>
                      ))}
                      {!(stats.trialsExpiring || []).length ? <p className="text-sm text-slate-500">None soon.</p> : null}
                    </div>
                  </section>
                </div>
              </>
            ) : null}

            {tab === 'rent' ? (
              <>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Stat label="Rented" value={rentStats.rentedCentres || 0} />
                  <Stat label="Expected / month" value={formatMoney(rentStats.monthlyExpected || 0)} />
                  <Stat label="Collected this month" value={formatMoney(rentStats.collectedThisMonth || 0)} />
                  <Stat label="Overdue" value={formatMoney(rentStats.overdueAmount || 0)} hint={`${rentStats.overdueCount || 0} centres`} />
                </div>
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
                    App rent · {tenants.length} centres
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Centre (rented to)</th>
                          <th className="px-4 py-3">Login given</th>
                          <th className="px-4 py-3">Rent</th>
                          <th className="px-4 py-3">Next due</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tenants.map((t) => {
                          const rent = t.rent || {};
                          return (
                            <tr key={t.id} className="border-t border-slate-100">
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-900">{t.name}</div>
                                <div className="text-xs text-slate-400">{t.slug}</div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="text-slate-800">{t.owner?.name || '—'}</div>
                                <div className="text-xs text-slate-500">{t.owner?.email || '—'}</div>
                                {t.owner?.mobile ? <div className="text-xs text-slate-400">{t.owner.mobile}</div> : null}
                              </td>
                              <td className="px-4 py-3">
                                {rent.amount > 0 ? (
                                  <>
                                    <div className="font-semibold">{formatMoney(rent.amount)}</div>
                                    <div className="text-xs text-slate-400">{rent.cycle}</div>
                                  </>
                                ) : (
                                  <span className="text-slate-400">Not set</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                {rent.nextDueDate ? formatDate(rent.nextDueDate) : '—'}
                              </td>
                              <td className="px-4 py-3">
                                <Pill status={rent.status || 'free'}>{rent.status || 'free'}</Pill>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-2">
                                  <button type="button" className="text-sm font-medium text-brand-600" onClick={() => openRentEdit(t)}>
                                    Set rent
                                  </button>
                                  {rent.amount > 0 ? (
                                    <button
                                      type="button"
                                      disabled={busyId === t.id}
                                      className="text-sm font-medium text-emerald-700 disabled:opacity-50"
                                      onClick={() => markRentPaid(t)}
                                    >
                                      Mark paid
                                    </button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {!tenants.length && !loading ? <p className="px-4 py-8 text-sm text-slate-500">No centres yet.</p> : null}
                  </div>
                </section>
              </>
            ) : null}

            {tab === 'centres' ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">Centres · {tenants.length}</div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Centre</th>
                        <th className="px-4 py-3">Owner login</th>
                        <th className="px-4 py-3">Plan</th>
                        <th className="px-4 py-3">Rent</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tenants.map((t) => (
                        <tr key={t.id} className="border-t border-slate-100">
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{t.name}</div>
                            <div className="text-xs text-slate-400">
                              {t.slug} · {t.members} users · {t.students} students
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-slate-800">{t.owner?.name || '—'}</div>
                            <div className="text-xs text-slate-500">{t.owner?.email || '—'}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div>{t.subscription?.plan?.name || '—'}</div>
                            <Pill status={t.subscription?.status || t.status}>{t.subscription?.status || t.status}</Pill>
                          </td>
                          <td className="px-4 py-3">
                            {t.rent?.amount > 0 ? formatMoney(t.rent.amount) : '—'}
                            <div className="mt-1">
                              <Pill status={t.rent?.status || 'free'}>{t.rent?.status || 'free'}</Pill>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Pill status={t.status}>{t.status}</Pill>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-2">
                              <button type="button" className="text-sm font-medium text-brand-600" onClick={() => openRentEdit(t)}>
                                Set rent
                              </button>
                              {t.status !== 'suspended' ? (
                                <button
                                  type="button"
                                  disabled={busyId === t.id}
                                  className="text-sm font-medium text-rose-600 disabled:opacity-50"
                                  onClick={() => setCentreStatus(t.id, 'suspended')}
                                >
                                  Suspend
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyId === t.id}
                                  className="text-sm font-medium text-slate-700 disabled:opacity-50"
                                  onClick={() => setCentreStatus(t.id, 'active')}
                                >
                                  Activate
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {tab === 'accounts' ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
                  Accounts given · {accounts.length}
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">User</th>
                        <th className="px-4 py-3">Login</th>
                        <th className="px-4 py-3">Workspace</th>
                        <th className="px-4 py-3">Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accounts.map((u) => (
                        <tr key={u.id} className="border-t border-slate-100">
                          <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                          <td className="px-4 py-3">
                            <div className="text-slate-800">{u.email}</div>
                            <div className="text-xs text-slate-400">{u.mobile || '—'}</div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {(u.workspaces || []).map((w) => w.tenantName).join(', ') || '—'}
                          </td>
                          <td className="px-4 py-3 text-slate-500">{formatDate(u.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {tab === 'payments' ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
                  Plan payments · {invoices.length}
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">When</th>
                        <th className="px-4 py-3">Centre</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => (
                        <tr key={inv.id} className="border-t border-slate-100">
                          <td className="px-4 py-3 text-slate-500">{formatDate(inv.paidAt || inv.createdAt)}</td>
                          <td className="px-4 py-3 font-medium text-slate-900">{inv.tenant?.name || '—'}</td>
                          <td className="px-4 py-3 font-semibold">{formatMoney(inv.amount)}</td>
                          <td className="px-4 py-3">
                            <Pill status={inv.status}>{inv.status}</Pill>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {tab === 'activity' ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">Recent activity</div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">When</th>
                        <th className="px-4 py-3">Action</th>
                        <th className="px-4 py-3">Entity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data?.logs || []).map((log) => (
                        <tr key={log.id || log._id} className="border-t border-slate-100">
                          <td className="px-4 py-3 text-slate-500">{formatDate(log.createdAt)}</td>
                          <td className="px-4 py-3 font-medium text-slate-900">{log.action}</td>
                          <td className="px-4 py-3 text-slate-500">
                            {log.entityType || '—'}
                            {log.entityId ? ` · ${String(log.entityId).slice(0, 12)}` : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </div>
        </main>
      </div>

      {rentEdit ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={saveRent}
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900">Set app rent · {rentEdit.tenantName}</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600">
                Rent amount (₹)
                <input
                  type="number"
                  min="0"
                  required
                  value={rentEdit.amount}
                  onChange={(e) => setRentEdit({ ...rentEdit, amount: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Cycle
                <select
                  value={rentEdit.cycle}
                  onChange={(e) => setRentEdit({ ...rentEdit, cycle: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Start date
                <input
                  type="date"
                  value={rentEdit.startDate}
                  onChange={(e) => setRentEdit({ ...rentEdit, startDate: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Next due
                <input
                  type="date"
                  value={rentEdit.nextDueDate}
                  onChange={(e) => setRentEdit({ ...rentEdit, nextDueDate: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 sm:col-span-2">
                Status
                <select
                  value={rentEdit.status}
                  onChange={(e) => setRentEdit({ ...rentEdit, status: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="paid">Paid</option>
                  <option value="due">Due</option>
                  <option value="overdue">Overdue</option>
                  <option value="free">Free / no rent</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-600 sm:col-span-2">
                Notes
                <textarea
                  rows={2}
                  value={rentEdit.notes}
                  onChange={(e) => setRentEdit({ ...rentEdit, notes: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded-xl border border-slate-200 px-3 py-2 text-sm" onClick={() => setRentEdit(null)}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={rentSaving}
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {rentSaving ? 'Saving…' : 'Save rent'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
