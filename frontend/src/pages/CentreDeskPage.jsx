import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { toastError, toastSuccess } from '../utils/toast';
import PageHeader from '../components/PageHeader';
import AddDialog, { FormField } from '../components/AddDialog';
import StatusBadge from '../components/StatusBadge';
import StatCard from '../components/StatCard';
import EmptyState from '../components/EmptyState';
import { confirmAction } from '../components/confirmAction';
import { IconButton, TrashIcon } from '../components/icons';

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
      api
        .get('/instructors', { params: { status: 'active' } })
        .then((r) => setInstructors(r.data.instructors || []));
    } else if (tab === 'timetable') {
      api.get('/centre-desk/timetable').then((r) => setSlots(r.data.slots || []));
    } else if (tab === 'expenses') {
      api.get('/centre-desk/expenses', { params: { month: payMonth, year: payYear } }).then((r) => {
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
      return false;
    }
  }

  async function removeAnnouncement(id) {
    if (!(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' }))) return;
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
      return false;
    }
  }

  async function removeClass(id) {
    if (!(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' }))) return;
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
      return false;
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
      <PageHeader title={tabMeta?.label || 'Centre desk'} />

      {error ? <div className="alert alert-error">{error}</div> : null}

      {tab === 'announcements' ? (
        <div className="space-y-4">
          <AddDialog label="New announcement" submitLabel="Post announcement" onSubmit={addAnnouncement}>
            <FormField label="Title *">
              <input
                required
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Message for parents" wide>
              <textarea
                value={annForm.body}
                onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
                rows={3}
                className="input"
              />
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {announcements.map((a) => (
              <li key={a.id} className="list-row">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-semibold text-slate-900">{a.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{a.body}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {a.createdAt ? new Date(a.createdAt).toLocaleString() : ''}
                    </p>
                  </div>
                  <IconButton label="Delete" tone="danger" onClick={() => removeAnnouncement(a.id)}>
                    <TrashIcon />
                  </IconButton>
                </div>
              </li>
            ))}
            {announcements.length === 0 ? (
              <EmptyState
                title="No announcements yet"
                description="Post an update and parents see it in their portal."
              />
            ) : null}
          </ul>
        </div>
      ) : null}

      {tab === 'trials' ? (
        <div className="space-y-4">
          {publicUrl ? (
            <div className="card break-words px-5 py-4 text-sm text-slate-700">
              Public trial form:{' '}
              <a href={publicUrl} target="_blank" rel="noreferrer" className="font-medium underline">
                {publicUrl}
              </a>
              <button
                type="button"
                className="link-action ml-2"
                onClick={() => navigator.clipboard?.writeText(publicUrl)}
              >
                Copy
              </button>
            </div>
          ) : null}
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="table-head">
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
                      <p className="text-[15px] font-semibold text-slate-900">{t.name}</p>
                      <p className="text-xs text-slate-500">{t.note || t.grade || ''}</p>
                    </td>
                    <td className="px-3 py-2">{t.phone}</td>
                    <td className="px-3 py-2 text-xs">{t.preferredDate || '—'}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={t.status || 'new'} />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {t.status !== 'converted' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setTrialStatus(t.id, 'scheduled')}
                              className="btn btn-secondary btn-sm"
                            >
                              Schedule
                            </button>
                            <button
                              type="button"
                              onClick={() => convertTrial(t.id)}
                              className="btn btn-success btn-sm"
                            >
                              Convert
                            </button>
                            <button
                              type="button"
                              onClick={() => setTrialStatus(t.id, 'lost')}
                              className="btn btn-soft-red btn-sm"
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
            {trials.length === 0 ? <p className="empty-row">No trial bookings yet.</p> : null}
          </div>
        </div>
      ) : null}

      {tab === 'classes' ? (
        <div className="space-y-4">
          <AddDialog label="Add online class" submitLabel="Save link" onSubmit={saveClass}>
            <FormField label="Class name *">
              <input
                required
                value={classForm.title}
                onChange={(e) => setClassForm({ ...classForm, title: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Meeting link *">
              <input
                required
                value={classForm.link}
                onChange={(e) => setClassForm({ ...classForm, link: e.target.value })}
                placeholder="Zoom / Meet link"
                className="input"
              />
            </FormField>
            <FormField label="Batch">
              <input
                value={classForm.batch}
                onChange={(e) => setClassForm({ ...classForm, batch: e.target.value })}
                placeholder="Batch (optional)"
                className="input"
              />
            </FormField>
            <FormField label="Schedule">
              <input
                value={classForm.schedule}
                onChange={(e) => setClassForm({ ...classForm, schedule: e.target.value })}
                placeholder="Schedule e.g. Mon 6pm"
                className="input"
              />
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {classes.map((c) => (
              <li key={c.id} className="flex items-center justify-between list-row">
                <div>
                  <p className="text-[15px] font-semibold text-slate-900">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {c.batch || 'All'} · {c.schedule || '—'}
                  </p>
                  <a
                    href={c.link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-brand-700 underline"
                  >
                    Open meeting
                  </a>
                </div>
                <IconButton label="Delete" tone="danger" onClick={() => removeClass(c.id)}>
                  <TrashIcon />
                </IconButton>
              </li>
            ))}
            {classes.length === 0 ? (
              <li>
                <EmptyState
                  title="No online classes yet"
                  description="Save a Zoom or Meet link so staff and parents can open it."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {tab === 'referrals' ? (
        <div className="space-y-4">
          <AddDialog label="Log referral" submitLabel="Log referral" onSubmit={addReferral}>
            <FormField label="Referrer name *">
              <input
                required
                value={refForm.referrerName}
                onChange={(e) => setRefForm({ ...refForm, referrerName: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="New student / lead *">
              <input
                required
                value={refForm.referredName}
                onChange={(e) => setRefForm({ ...refForm, referredName: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Phone">
              <input
                value={refForm.phone}
                onChange={(e) => setRefForm({ ...refForm, phone: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Reward">
              <input
                value={refForm.reward}
                onChange={(e) => setRefForm({ ...refForm, reward: e.target.value })}
                placeholder="Reward e.g. ₹500 off"
                className="input"
              />
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {referrals.map((r) => (
              <li key={r.id} className="flex items-center justify-between list-row text-sm">
                <div>
                  <p className="text-[15px] font-semibold text-slate-900">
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
                    className="btn btn-success btn-sm"
                  >
                    Mark rewarded
                  </button>
                ) : null}
              </li>
            ))}
            {referrals.length === 0 ? (
              <li>
                <EmptyState
                  title="No referrals yet"
                  description="Log who referred a new student and the reward you promised."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {tab === 'payroll' ? (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-end gap-2 p-4">
            <label className="text-xs text-slate-600">
              Month
              <input
                type="number"
                min="1"
                max="12"
                value={payMonth}
                onChange={(e) => setPayMonth(e.target.value)}
                className="input mt-1 block w-20"
              />
            </label>
            <label className="text-xs text-slate-600">
              Year
              <input
                type="number"
                value={payYear}
                onChange={(e) => setPayYear(e.target.value)}
                className="input mt-1 block w-24"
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
              className="btn btn-primary"
            >
              Generate from instructors
            </button>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="table-head">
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
                    <td className="px-3 py-2">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {p.status !== 'paid' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/centre-desk/payroll/${p.id}`, { status: 'paid' });
                              load();
                            }}
                            className="btn btn-success btn-sm"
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
                          className="btn btn-secondary btn-sm"
                        >
                          Slip PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {payroll.length === 0 ? <p className="empty-row">No payroll runs for this month yet.</p> : null}
          </div>
        </div>
      ) : null}

      {tab === 'whatsapp' ? (
        <div className="space-y-4">
          <div className="card p-4">
            <p className="text-sm text-slate-600">
              Bring in approved WhatsApp templates, then map them to fee, absent and announcement messages.
              The platform team connects the WhatsApp account.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Last sync: {waSync.sync?.syncedAt ? new Date(waSync.sync.syncedAt).toLocaleString() : 'never'}
              {waSync.sync?.reason ? ` · ${waSync.sync.reason}` : ''}
            </p>
            <button
              type="button"
              className="btn btn-primary mt-3"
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
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="table-head">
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
                        <p className="text-[15px] font-semibold text-slate-900">{t.code}</p>
                        <p className="text-xs text-slate-500">{t.name}</p>
                      </td>
                      <td className="px-3 py-2 text-xs">{t.metaName || '—'}</td>
                      <td className="px-3 py-2 text-xs">{t.metaLanguage || '—'}</td>
                      <td className="px-3 py-2">
                        <select
                          className="input input-sm max-w-[160px]"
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
          <AddDialog
            label="Request leave"
            submitLabel="Submit leave"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/centre-desk/leaves', leaveForm);
                setLeaveForm({ instructorId: '', fromDate: '', toDate: '', reason: '' });
                toastSuccess('Leave requested');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
                return false;
              }
            }}
          >
            <FormField label="Staff member *">
              <select
                required
                value={leaveForm.instructorId}
                onChange={(e) => setLeaveForm({ ...leaveForm, instructorId: e.target.value })}
                className="input"
              >
                <option value="">Select staff</option>
                {instructors.map((i) => (
                  <option key={i._id} value={i._id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="From *">
              <input
                type="date"
                required
                value={leaveForm.fromDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="To *">
              <input
                type="date"
                required
                value={leaveForm.toDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Reason">
              <input
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                className="input"
              />
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {leaves.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 list-row text-sm">
                <div>
                  <p className="text-[15px] font-semibold text-slate-900">{l.staffName}</p>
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
                      className="btn btn-success btn-sm"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.patch(`/centre-desk/leaves/${l.id}`, { status: 'rejected' });
                        load();
                      }}
                      className="btn btn-soft-red btn-sm"
                    >
                      Reject
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
            {leaves.length === 0 ? (
              <li>
                <EmptyState
                  title="No leave requests"
                  description="Requests from staff appear here for approval."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {tab === 'timetable' ? (
        <div className="space-y-4">
          <AddDialog
            label="Add slot"
            title="Add timetable slot"
            submitLabel="Add slot"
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
                return false;
              }
            }}
          >
            <FormField label="Day">
              <select
                value={slotForm.day}
                onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value })}
                className="input"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Start time">
              <input
                type="time"
                value={slotForm.startTime}
                onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="End time">
              <input
                type="time"
                value={slotForm.endTime}
                onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Class title *" wide>
              <input
                required
                value={slotForm.title}
                onChange={(e) => setSlotForm({ ...slotForm, title: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Batch">
              <input
                value={slotForm.batch}
                onChange={(e) => setSlotForm({ ...slotForm, batch: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Instructor">
              <input
                value={slotForm.instructorName}
                onChange={(e) => setSlotForm({ ...slotForm, instructorName: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Room">
              <input
                value={slotForm.room}
                onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                className="input"
              />
            </FormField>
          </AddDialog>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {WEEKDAYS.map((day) => (
              <div key={day} className="card p-3">
                <p className="section-title">{day}</p>
                {!slots.some((s) => s.day === day) ? (
                  <p className="mt-1 text-sm text-slate-500">No classes</p>
                ) : null}
                <ul className="mt-2 space-y-2">
                  {slots
                    .filter((s) => s.day === day)
                    .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)))
                    .map((s) => (
                      <li key={s.id} className="rounded-xl bg-brand-50 px-3 py-2 text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="text-[15px] font-semibold text-slate-900">{s.title}</span>
                          <IconButton
                            label="Delete class"
                            tone="danger"
                            className="-my-1.5 -mr-2"
                            onClick={async () => {
                              if (
                                !(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' }))
                              )
                                return;
                              await api.delete(`/centre-desk/timetable/${s.id}`);
                              load();
                            }}
                          >
                            <TrashIcon />
                          </IconButton>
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
          <AddDialog
            label="Add expense"
            submitLabel="Add expense"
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
                return false;
              }
            }}
          >
            <FormField label="Expense title *">
              <input
                required
                value={expenseForm.title}
                onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Amount (₹) *">
              <input
                required
                type="number"
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                placeholder="Amount"
                className="input"
              />
            </FormField>
            <FormField label="Category">
              <input
                value={expenseForm.category}
                onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Date">
              <input
                type="date"
                value={expenseForm.date}
                onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                className="input"
              />
            </FormField>
          </AddDialog>
          <div className="max-w-xs">
            <StatCard
              icon="receipt"
              label="Spent this month"
              value={<>₹{Number(expenseTotal || 0).toLocaleString('en-IN')}</>}
            />
          </div>
          <ul className="space-y-2">
            {expenses.map((e) => (
              <li key={e.id} className="flex items-center justify-between list-row text-sm">
                <div>
                  <p className="text-[15px] font-semibold text-slate-900">{e.title}</p>
                  <p className="text-xs text-slate-500">
                    {e.date} · {e.category}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[15px] font-semibold text-slate-900">
                    ₹{Number(e.amount || 0).toLocaleString('en-IN')}
                  </span>
                  <IconButton
                    label="Delete"
                    tone="danger"

                    onClick={async () => {
                      if (!(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' })))
                        return;
                      await api.delete(`/centre-desk/expenses/${e.id}`);
                      load();
                    }}
                  >
                    <TrashIcon />
                  </IconButton>
                </div>
              </li>
            ))}
            {expenses.length === 0 ? (
              <li>
                <EmptyState
                  title="No expenses this month"
                  description="Add rent, salaries or supplies to see the monthly total."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {tab === 'homework' ? (
        <div className="space-y-4">
          <AddDialog
            label="Add homework"
            submitLabel="Add homework"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/centre-desk/homework', hwForm);
                setHwForm({ title: '', body: '', batch: '', dueDate: '' });
                toastSuccess('Homework posted');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
                return false;
              }
            }}
          >
            <FormField label="Homework title *">
              <input
                required
                value={hwForm.title}
                onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Instructions" wide>
              <textarea
                value={hwForm.body}
                onChange={(e) => setHwForm({ ...hwForm, body: e.target.value })}
                rows={3}
                className="input"
              />
            </FormField>
            <FormField label="Batch">
              <input
                value={hwForm.batch}
                onChange={(e) => setHwForm({ ...hwForm, batch: e.target.value })}
                placeholder="Batch (optional)"
                className="input"
              />
            </FormField>
            <FormField label="Due date">
              <input
                type="date"
                value={hwForm.dueDate}
                onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })}
                className="input"
              />
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {homework.map((h) => (
              <li key={h.id} className="list-row">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-semibold text-slate-900">{h.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{h.body}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {h.batch || 'All batches'} · due {h.dueDate || '—'}
                    </p>
                  </div>
                  <IconButton
                    label="Delete"
                    tone="danger"

                    onClick={async () => {
                      if (!(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' })))
                        return;
                      await api.delete(`/centre-desk/homework/${h.id}`);
                      load();
                    }}
                  >
                    <TrashIcon />
                  </IconButton>
                </div>
              </li>
            ))}
            {homework.length === 0 ? (
              <li>
                <EmptyState
                  title="No homework yet"
                  description="Post homework for a batch with a due date."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
