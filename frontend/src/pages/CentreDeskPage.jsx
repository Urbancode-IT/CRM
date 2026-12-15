import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { toastError, toastSuccess } from '../utils/toast';

const TABS = [
  { id: 'announcements', label: 'Announcements' },
  { id: 'trials', label: 'Trial bookings' },
  { id: 'classes', label: 'Online classes' },
  { id: 'referrals', label: 'Referrals' },
  { id: 'payroll', label: 'Staff payroll' },
  { id: 'whatsapp', label: 'WhatsApp sync' },
  { id: 'leaves', label: 'Staff leave' },
  { id: 'timetable', label: 'Timetable' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'homework', label: 'Homework' },
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TAB_IDS = new Set(TABS.map((t) => t.id));

export default function CentreDeskPage() {
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = TAB_IDS.has(tabParam) ? tabParam : 'announcements';
  const [announcements, setAnnouncements] = useState([]);
  const [trials, setTrials] = useState([]);
  const [publicUrl, setPublicUrl] = useState('');
  const [classes, setClasses] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [waSync, setWaSync] = useState({ sync: { templates: [] }, channelTemplates: [] });
  const [leaves, setLeaves] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [slots, setSlots] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [expenseTotal, setExpenseTotal] = useState(0);
  const [homework, setHomework] = useState([]);
  const [error, setError] = useState('');
  const [annForm, setAnnForm] = useState({ title: '', body: '' });
  const [classForm, setClassForm] = useState({ title: '', link: '', batch: '', schedule: '' });
  const [refForm, setRefForm] = useState({ referrerName: '', referredName: '', phone: '', reward: '' });
  const [leaveForm, setLeaveForm] = useState({ instructorId: '', fromDate: '', toDate: '', reason: '' });
  const [slotForm, setSlotForm] = useState({
    day: 'Mon',
    startTime: '09:00',
    endTime: '10:00',
    title: '',
    batch: '',
    instructorName: '',
    room: '',
  });
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    amount: '',
    category: 'General',
    date: new Date().toISOString().slice(0, 10),
  });
  const [hwForm, setHwForm] = useState({ title: '', body: '', batch: '', dueDate: '' });
  const now = new Date();
  const [payMonth, setPayMonth] = useState(String(now.getMonth() + 1));
  const [payYear, setPayYear] = useState(String(now.getFullYear()));

  function load() {
    setError('');
    if (tab === 'announcements') {
      api.get('/centre-desk/announcements').then((r) => setAnnouncements(r.data.announcements || []));
    } else if (tab === 'trials') {
      api.get('/centre-desk/trials').then((r) => {
        setTrials(r.data.trials || []);
        setPublicUrl(r.data.publicUrl || '');
      });
    } else if (tab === 'classes') {
      api.get('/centre-desk/online-classes').then((r) => setClasses(r.data.classes || []));
    } else if (tab === 'referrals') {
      api.get('/centre-desk/referrals').then((r) => setReferrals(r.data.referrals || []));
    } else if (tab === 'payroll') {
      api
        .get('/centre-desk/payroll', { params: { month: payMonth, year: payYear } })
        .then((r) => setPayroll(r.data.runs || []));
    } else if (tab === 'whatsapp') {
      api.get('/centre-desk/whatsapp-sync').then((r) => setWaSync(r.data));
    } else if (tab === 'leaves') {
      api.get('/centre-desk/leaves').then((r) => setLeaves(r.data.leaves || []));
      api.get('/instructors', { params: { status: 'active' } }).then((r) => setInstructors(r.data.instructors || []));
    } else if (tab === 'timetable') {
      api.get('/centre-desk/timetable').then((r) => setSlots(r.data.slots || []));
    } else if (tab === 'expenses') {
      api
        .get('/centre-desk/expenses', { params: { month: payMonth, year: payYear } })
        .then((r) => {
          setExpenses(r.data.expenses || []);
          setExpenseTotal(r.data.total || 0);
        });
    } else if (tab === 'homework') {
      api.get('/centre-desk/homework').then((r) => setHomework(r.data.homework || []));
    }
  }

  useEffect(load, [tab, payMonth, payYear]);

  async function addAnnouncement(e) {
    e.preventDefault();
    try {
      await api.post('/centre-desk/announcements', annForm);
      setAnnForm({ title: '', body: '' });
      toastSuccess('Announcement posted');
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Failed');
    }
  }

  async function removeAnnouncement(id) {
    try {
      await api.delete(`/centre-desk/announcements/${id}`);
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Delete failed');
    }
  }

  async function setTrialStatus(id, status) {
    try {
      await api.patch(`/centre-desk/trials/${id}`, { status });
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Update failed');
    }
  }

  async function convertTrial(id) {
    try {
      await api.post(`/centre-desk/trials/${id}/convert`, {});
      toastSuccess('Converted to student');
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Convert failed');
    }
  }

  async function saveClass(e) {
    e.preventDefault();
    try {
      await api.post('/centre-desk/online-classes', classForm);
      setClassForm({ title: '', link: '', batch: '', schedule: '' });
      toastSuccess('Class link saved');
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Save failed');
    }
  }

  async function removeClass(id) {
    try {
      await api.delete(`/centre-desk/online-classes/${id}`);
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Delete failed');
    }
  }

  async function addReferral(e) {
    e.preventDefault();
    try {
      await api.post('/centre-desk/referrals', refForm);
      setRefForm({ referrerName: '', referredName: '', phone: '', reward: '' });
      toastSuccess('Referral logged');
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Failed');
    }
  }

  async function markReferralPaid(id) {
    try {
      await api.patch(`/centre-desk/referrals/${id}`, { status: 'rewarded' });
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Update failed');
    }
  }

  const tabMeta = TABS.find((t) => t.id === tab);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-xl font-semibold text-slate-900">
          {tabMeta?.label || 'Centre desk'}
        </h1>
      </div>

      {error ? <div className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div> : null}

      {tab === 'announcements' ? (
        <div className="space-y-4">
          <form onSubmit={addAnnouncement} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4">
            <input
              required
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              placeholder="Title"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
              placeholder="Message for parents"
              rows={3}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Post announcement
            </button>
          </form>
          <ul className="space-y-2">
            {announcements.map((a) => (
              <li key={a.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900">{a.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{a.body}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {a.createdAt ? new Date(a.createdAt).toLocaleString() : ''}
                    </p>
                  </div>
                  <button type="button" onClick={() => removeAnnouncement(a.id)} className="text-xs text-rose-600">
                    Delete
                  </button>
                </div>
              </li>
            ))}
            {announcements.length === 0 ? <p className="text-sm text-slate-500">No announcements yet.</p> : null}
          </ul>
        </div>
      ) : null}

      {tab === 'trials' ? (
        <div className="space-y-4">
          {publicUrl ? (
            <div className="rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-950">
              Public trial form:{' '}
              <a href={publicUrl} target="_blank" rel="noreferrer" className="font-medium underline">
                {publicUrl}
              </a>
              <button
                type="button"
                className="ml-2 text-xs underline"
                onClick={() => navigator.clipboard?.writeText(publicUrl)}
              >
                Copy
              </button>
            </div>
          ) : null}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">When</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {trials.map((t) => (
                  <tr key={t.id} className="border-t border-slate-100">
                    <td className="px-3 py-2">
                      <p className="font-medium">{t.name}</p>
                      <p className="text-xs text-slate-500">{t.note || t.grade || ''}</p>
                    </td>
                    <td className="px-3 py-2">{t.phone}</td>
                    <td className="px-3 py-2 text-xs">{t.preferredDate || '—'}</td>
                    <td className="px-3 py-2 capitalize">{t.status || 'new'}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {t.status !== 'converted' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setTrialStatus(t.id, 'scheduled')}
                              className="rounded border border-slate-200 px-2 py-0.5 text-xs"
                            >
                              Schedule
                            </button>
                            <button
                              type="button"
                              onClick={() => convertTrial(t.id)}
                              className="rounded bg-emerald-600 px-2 py-0.5 text-xs text-white"
                            >
                              Convert
                            </button>
                            <button
                              type="button"
                              onClick={() => setTrialStatus(t.id, 'lost')}
                              className="rounded border border-rose-200 px-2 py-0.5 text-xs text-rose-700"
                            >
                              Lost
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-emerald-700">Student created</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {trials.length === 0 ? <p className="px-3 py-6 text-sm text-slate-500">No trial bookings yet.</p> : null}
          </div>
        </div>
      ) : null}

      {tab === 'classes' ? (
        <div className="space-y-4">
          <form onSubmit={saveClass} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2">
            <input
              required
              value={classForm.title}
              onChange={(e) => setClassForm({ ...classForm, title: e.target.value })}
              placeholder="Class name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              value={classForm.link}
              onChange={(e) => setClassForm({ ...classForm, link: e.target.value })}
              placeholder="Zoom / Meet link"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={classForm.batch}
              onChange={(e) => setClassForm({ ...classForm, batch: e.target.value })}
              placeholder="Batch (optional)"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={classForm.schedule}
              onChange={(e) => setClassForm({ ...classForm, schedule: e.target.value })}
              placeholder="Schedule e.g. Mon 6pm"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Save link
            </button>
          </form>
          <ul className="space-y-2">
            {classes.map((c) => (
              <li key={c.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
                <div>
                  <p className="font-medium">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {c.batch || 'All'} · {c.schedule || '—'}
                  </p>
                  <a href={c.link} target="_blank" rel="noreferrer" className="text-xs text-brand-700 underline">
                    Open meeting
                  </a>
                </div>
                <button type="button" onClick={() => removeClass(c.id)} className="text-xs text-rose-600">
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === 'referrals' ? (
        <div className="space-y-4">
          <form onSubmit={addReferral} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2">
            <input
              required
              value={refForm.referrerName}
              onChange={(e) => setRefForm({ ...refForm, referrerName: e.target.value })}
              placeholder="Referrer name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              value={refForm.referredName}
              onChange={(e) => setRefForm({ ...refForm, referredName: e.target.value })}
              placeholder="New student / lead"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={refForm.phone}
              onChange={(e) => setRefForm({ ...refForm, phone: e.target.value })}
              placeholder="Phone"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={refForm.reward}
              onChange={(e) => setRefForm({ ...refForm, reward: e.target.value })}
              placeholder="Reward e.g. ₹500 off"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Log referral
            </button>
          </form>
          <ul className="space-y-2">
            {referrals.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {r.referrerName} → {r.referredName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {r.phone || '—'} · {r.reward || 'No reward'} · {r.status}
                  </p>
                </div>
                {r.status !== 'rewarded' ? (
                  <button
                    type="button"
                    onClick={() => markReferralPaid(r.id)}
                    className="rounded bg-emerald-600 px-2 py-1 text-xs text-white"
                  >
                    Mark rewarded
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === 'payroll' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-4">
            <label className="text-xs text-slate-600">
              Month
              <input
                type="number"
                min="1"
                max="12"
                value={payMonth}
                onChange={(e) => setPayMonth(e.target.value)}
                className="mt-1 block w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
            <label className="text-xs text-slate-600">
              Year
              <input
                type="number"
                value={payYear}
                onChange={(e) => setPayYear(e.target.value)}
                className="mt-1 block w-24 rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await api.post('/centre-desk/payroll/generate', {
                    month: Number(payMonth),
                    year: Number(payYear),
                  });
                  toastSuccess(`Generated ${res.data.created} slip(s)`);
                  load();
                } catch (err) {
                  toastError(err.response?.data?.message || 'Generate failed');
                }
              }}
              className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"
            >
              Generate from instructors
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Staff</th>
                  <th className="px-3 py-2">Days</th>
                  <th className="px-3 py-2">Gross</th>
                  <th className="px-3 py-2">Net</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payroll.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-medium">{p.staffName}</td>
                    <td className="px-3 py-2">{p.daysPresent}</td>
                    <td className="px-3 py-2">₹{Number(p.gross || 0).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2">₹{Number(p.net || 0).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2 capitalize">{p.status}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {p.status !== 'paid' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/centre-desk/payroll/${p.id}`, { status: 'paid' });
                              load();
                            }}
                            className="rounded bg-emerald-600 px-2 py-0.5 text-xs text-white"
                          >
                            Mark paid
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.get(`/centre-desk/payroll/${p.id}/slip`, {
                              responseType: 'blob',
                            });
                            const url = URL.createObjectURL(res.data);
                            window.open(url, '_blank', 'noopener');
                            setTimeout(() => URL.revokeObjectURL(url), 60_000);
                          }}
                          className="rounded border border-slate-200 px-2 py-0.5 text-xs"
                        >
                          Slip PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {payroll.length === 0 ? (
              <p className="px-3 py-6 text-sm text-slate-500">No payroll runs for this month yet.</p>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === 'whatsapp' ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-600">
              Sync approved templates from Meta (needs <code className="text-xs">WHATSAPP_BUSINESS_ACCOUNT_ID</code> in
              backend env). Map them to fee / absent / announcement codes.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Last sync: {waSync.sync?.syncedAt ? new Date(waSync.sync.syncedAt).toLocaleString() : 'never'}
              {waSync.sync?.reason ? ` · ${waSync.sync.reason}` : ''}
            </p>
            <button
              type="button"
              className="mt-3 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"
              onClick={async () => {
                try {
                  const res = await api.post('/centre-desk/whatsapp-sync');
                  toastSuccess(`Synced ${res.data.count || 0} template(s)`);
                  load();
                } catch (err) {
                  toastError(err.response?.data?.message || 'Sync failed');
                }
              }}
            >
              Sync from Meta
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Local code</th>
                  <th className="px-3 py-2">Meta template</th>
                  <th className="px-3 py-2">Lang</th>
                  <th className="px-3 py-2">Map</th>
                </tr>
              </thead>
              <tbody>
                {(waSync.channelTemplates || [])
                  .filter((t) => String(t.channel) === 'whatsapp')
                  .map((t) => (
                    <tr key={t.code} className="border-t border-slate-100">
                      <td className="px-3 py-2">
                        <p className="font-medium">{t.code}</p>
                        <p className="text-xs text-slate-500">{t.name}</p>
                      </td>
                      <td className="px-3 py-2 text-xs">{t.metaName || '—'}</td>
                      <td className="px-3 py-2 text-xs">{t.metaLanguage || '—'}</td>
                      <td className="px-3 py-2">
                        <select
                          className="max-w-[160px] rounded border border-slate-200 px-1 py-1 text-xs"
                          value={t.metaName || ''}
                          onChange={async (e) => {
                            const name = e.target.value;
                            const meta = (waSync.sync?.templates || []).find((x) => x.name === name);
                            await api.put(`/centre-desk/whatsapp-map/${t.code}`, {
                              metaName: name,
                              metaLanguage: meta?.language || 'en',
                            });
                            load();
                          }}
                        >
                          <option value="">—</option>
                          {(waSync.sync?.templates || [])
                            .filter((x) => String(x.status).toUpperCase() === 'APPROVED')
                            .map((x) => (
                              <option key={`${x.name}-${x.language}`} value={x.name}>
                                {x.name} ({x.language})
                              </option>
                            ))}
                        </select>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {(waSync.sync?.templates || []).length > 0 ? (
            <p className="text-xs text-slate-500">{waSync.sync.templates.length} Meta templates cached.</p>
          ) : null}
        </div>
      ) : null}

      {tab === 'leaves' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/centre-desk/leaves', leaveForm);
                setLeaveForm({ instructorId: '', fromDate: '', toDate: '', reason: '' });
                toastSuccess('Leave requested');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2"
          >
            <select
              required
              value={leaveForm.instructorId}
              onChange={(e) => setLeaveForm({ ...leaveForm, instructorId: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select staff</option>
              {instructors.map((i) => (
                <option key={i._id} value={i._id}>
                  {i.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={leaveForm.fromDate}
              onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={leaveForm.toDate}
              onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              placeholder="Reason"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Submit leave
            </button>
          </form>
          <ul className="space-y-2">
            {leaves.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">{l.staffName}</p>
                  <p className="text-xs text-slate-500">
                    {l.fromDate} → {l.toDate} · {l.reason || '—'} · {l.status}
                  </p>
                </div>
                {l.status === 'pending' ? (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await api.patch(`/centre-desk/leaves/${l.id}`, { status: 'approved' });
                        load();
                      }}
                      className="rounded bg-emerald-600 px-2 py-1 text-xs text-white"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.patch(`/centre-desk/leaves/${l.id}`, { status: 'rejected' });
                        load();
                      }}
                      className="rounded border border-rose-200 px-2 py-1 text-xs text-rose-700"
                    >
                      Reject
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === 'timetable' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/centre-desk/timetable', slotForm);
                setSlotForm({
                  day: 'Mon',
                  startTime: '09:00',
                  endTime: '10:00',
                  title: '',
                  batch: '',
                  instructorName: '',
                  room: '',
                });
                toastSuccess('Slot saved');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3"
          >
            <select
              value={slotForm.day}
              onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              {WEEKDAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="time"
              value={slotForm.startTime}
              onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="time"
              value={slotForm.endTime}
              onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              value={slotForm.title}
              onChange={(e) => setSlotForm({ ...slotForm, title: e.target.value })}
              placeholder="Class title"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm md:col-span-2"
            />
            <input
              value={slotForm.batch}
              onChange={(e) => setSlotForm({ ...slotForm, batch: e.target.value })}
              placeholder="Batch"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={slotForm.instructorName}
              onChange={(e) => setSlotForm({ ...slotForm, instructorName: e.target.value })}
              placeholder="Instructor"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={slotForm.room}
              onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
              placeholder="Room"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Add slot
            </button>
          </form>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {WEEKDAYS.map((day) => (
              <div key={day} className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-xs font-semibold uppercase text-slate-400">{day}</p>
                <ul className="mt-2 space-y-2">
                  {slots
                    .filter((s) => s.day === day)
                    .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)))
                    .map((s) => (
                      <li key={s.id} className="rounded-lg bg-slate-50 px-2 py-1.5 text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="font-medium">{s.title}</span>
                          <button
                            type="button"
                            className="text-xs text-rose-600"
                            onClick={async () => {
                              await api.delete(`/centre-desk/timetable/${s.id}`);
                              load();
                            }}
                          >
                            ×
                          </button>
                        </div>
                        <p className="text-xs text-slate-500">
                          {s.startTime}–{s.endTime || '—'} · {s.batch || 'All'} · {s.room || '—'}
                        </p>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'expenses' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/centre-desk/expenses', {
                  ...expenseForm,
                  amount: Number(expenseForm.amount),
                });
                setExpenseForm({
                  title: '',
                  amount: '',
                  category: 'General',
                  date: new Date().toISOString().slice(0, 10),
                });
                toastSuccess('Expense logged');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-4"
          >
            <input
              required
              value={expenseForm.title}
              onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
              placeholder="Expense title"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              required
              type="number"
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
              placeholder="Amount"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={expenseForm.category}
              onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
              placeholder="Category"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={expenseForm.date}
              onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Add expense
            </button>
          </form>
          <p className="text-sm text-slate-600">
            Month total: <span className="font-semibold">₹{Number(expenseTotal || 0).toLocaleString('en-IN')}</span>
          </p>
          <ul className="space-y-2">
            {expenses.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">{e.title}</p>
                  <p className="text-xs text-slate-500">
                    {e.date} · {e.category}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-medium">₹{Number(e.amount || 0).toLocaleString('en-IN')}</span>
                  <button
                    type="button"
                    className="text-xs text-rose-600"
                    onClick={async () => {
                      await api.delete(`/centre-desk/expenses/${e.id}`);
                      load();
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === 'homework' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/centre-desk/homework', hwForm);
                setHwForm({ title: '', body: '', batch: '', dueDate: '' });
                toastSuccess('Homework posted');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4"
          >
            <input
              required
              value={hwForm.title}
              onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })}
              placeholder="Homework title"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              value={hwForm.body}
              onChange={(e) => setHwForm({ ...hwForm, body: e.target.value })}
              placeholder="Instructions"
              rows={3}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="grid gap-2 md:grid-cols-2">
              <input
                value={hwForm.batch}
                onChange={(e) => setHwForm({ ...hwForm, batch: e.target.value })}
                placeholder="Batch (optional)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={hwForm.dueDate}
                onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Post homework
            </button>
          </form>
          <ul className="space-y-2">
            {homework.map((h) => (
              <li key={h.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="font-medium">{h.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{h.body}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {h.batch || 'All batches'} · due {h.dueDate || '—'}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-rose-600"
                    onClick={async () => {
                      await api.delete(`/centre-desk/homework/${h.id}`);
                      load();
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
