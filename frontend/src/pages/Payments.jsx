import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/format';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { IconButton, TrashIcon } from '../components/icons';
import { getApiErrorMessage } from '../utils/apiError';
import { isWorkspaceAdmin } from '../utils/roles';
import { toastError, toastSuccess } from '../utils/toast';

const METHODS = ['Cash', 'UPI', 'Bank', 'Card', 'Other'];

function endOfMonthIso(year, month) {
  const d = new Date(year, month, 0);
  return d.toISOString().slice(0, 10);
}

export default function Payments() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const now = new Date();
  const [payments, setPayments] = useState([]);
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [students, setStudents] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState([]);
  const [bulkConfirm, setBulkConfirm] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [form, setForm] = useState({
    student: '',
    amount: '',
    month: String(now.getMonth() + 1),
    year: String(now.getFullYear()),
    dueDate: endOfMonthIso(now.getFullYear(), now.getMonth() + 1),
    method: 'UPI',
  });
  const [payMethod, setPayMethod] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('list'); // list | family
  const [feeSettings, setFeeSettings] = useState({ upiId: '', payeeName: '', gstin: '', gstRate: '' });
  const [showUpiSettings, setShowUpiSettings] = useState(false);
  const [families, setFamilies] = useState([]);
  const [familyLoading, setFamilyLoading] = useState(false);
  const [linkBusy, setLinkBusy] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  async function deletePayment() {
    setDeleteBusy(true);
    try {
      await api.delete(`/payments/${deleting._id}`);
      setSelected((prev) => prev.filter((id) => id !== deleting._id));
      toastSuccess('Fee record deleted');
      load();
    } catch (err) {
      toastError(getApiErrorMessage(err, 'Could not delete fee record'));
    } finally {
      setDeleteBusy(false);
      setDeleting(null);
    }
  }

  function load() {
    setLoading(true);
    api
      .get('/payments', { params: status ? { status } : {} })
      .then((res) => setPayments(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load payments'))
      .finally(() => setLoading(false));
  }

  useEffect(load, [status]);
  useEffect(() => {
    api.get('/students', { params: { status: 'active' } }).then((res) => {
      const data = res.data;
      setStudents(Array.isArray(data) ? data : data.items || []);
    });
    api
      .get('/payments/fee-collection')
      .then((res) =>
        setFeeSettings({
          upiId: res.data.upiId || '',
          payeeName: res.data.payeeName || '',
          gstin: res.data.gstin || '',
          gstRate: res.data.gstRate != null ? String(res.data.gstRate) : '',
          managed: res.data.managedByPlatform === true,
        })
      )
      .catch(() => {});
  }, []);

  function loadFamilies() {
    setFamilyLoading(true);
    api
      .get('/payments/family-dues')
      .then((res) => setFamilies(res.data.families || []))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load family dues'))
      .finally(() => setFamilyLoading(false));
  }

  useEffect(() => {
    if (view === 'family') loadFamilies();
  }, [view]);

  useEffect(() => {
    const next = status ? { status } : {};
    setSearchParams(next, { replace: true });
  }, [status, setSearchParams]);

  const summary = useMemo(() => {
    const collected = payments
      .filter((p) => p.status === 'paid')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const pending = payments
      .filter((p) => p.status === 'pending' || p.status === 'overdue')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const overdue = payments.filter((p) => p.status === 'overdue').length;
    return { collected, pending, overdue, count: payments.length };
  }, [payments]);

  const unpaidIds = useMemo(
    () => payments.filter((p) => p.status !== 'paid').map((p) => p._id),
    [payments]
  );

  function onStudentPick(studentId) {
    const s = students.find((x) => x._id === studentId);
    const year = Number(form.year) || now.getFullYear();
    const month = Number(form.month) || now.getMonth() + 1;
    setForm({
      ...form,
      student: studentId,
      amount: s?.monthlyFee != null ? String(s.monthlyFee) : form.amount,
      dueDate: endOfMonthIso(year, month),
    });
  }

  function toggleSelect(id) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleSelectAllUnpaid() {
    if (selected.length === unpaidIds.length) setSelected([]);
    else setSelected(unpaidIds);
  }

  async function handleMarkPaid(id) {
    setError('');
    setMessage('');
    try {
      await api.patch(`/payments/${id}/mark-paid`, {
        method: payMethod[id] || 'UPI',
      });
      toastSuccess('Marked paid');
      setMessage('Marked paid · receipt emailed if parent email exists');
      load();
    } catch (err) {
      const msg = err.response?.data?.message || 'Mark paid failed';
      setError(msg);
      toastError(msg);
    }
  }

  async function saveUpiSettings(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await api.put('/payments/fee-collection', {
        // The platform sets the UPI account; the centre keeps its own tax details.
        ...(feeSettings.managed ? {} : { upiId: feeSettings.upiId, payeeName: feeSettings.payeeName }),
        gstin: feeSettings.gstin,
        gstRate: Number(feeSettings.gstRate) || 0,
      });
      setFeeSettings({
        managed: feeSettings.managed,
        upiId: res.data.upiId || '',
        payeeName: res.data.payeeName || '',
        gstin: res.data.gstin || '',
        gstRate: res.data.gstRate != null ? String(res.data.gstRate) : '',
      });
      setShowUpiSettings(false);
      toastSuccess('Fee collection settings saved');
    } catch (err) {
      toastError(err.response?.data?.message || 'Could not save UPI settings');
    }
  }

  async function sendPayLink(id) {
    setLinkBusy(id);
    setError('');
    try {
      const res = await api.post(`/payments/${id}/pay-link`);
      toastSuccess(res.data.upiUrl ? 'UPI pay link sent' : 'Reminder sent');
      setMessage(res.data.upiUrl ? 'UPI pay link sent to parent WhatsApp/SMS/email' : 'Pay reminder sent');
    } catch (err) {
      const msg = err.response?.data?.message || 'Pay link failed';
      setError(msg);
      toastError(msg);
      if (String(msg).toLowerCase().includes('upi')) setShowUpiSettings(true);
    } finally {
      setLinkBusy('');
    }
  }

  async function markFamilyPaid(family) {
    if (!family?.paymentIds?.length) return;
    setBulkBusy(true);
    try {
      const res = await api.post('/payments/bulk-mark-paid', {
        ids: family.paymentIds,
        method: 'UPI',
      });
      toastSuccess(`Family: marked ${res.data.marked} paid`);
      load();
      loadFamilies();
    } catch (err) {
      toastError(err.response?.data?.message || 'Family mark paid failed');
    } finally {
      setBulkBusy(false);
    }
  }

  async function remindFamily(family) {
    if (!family?.paymentIds?.length) return;
    setBulkBusy(true);
    try {
      const res = await api.post('/payments/bulk-remind', { ids: family.paymentIds });
      toastSuccess(`Family reminders: ${res.data.reminded}`);
    } catch (err) {
      toastError(err.response?.data?.message || 'Family remind failed');
    } finally {
      setBulkBusy(false);
    }
  }

  async function openReceipt(id) {
    setError('');
    try {
      const res = await api.get(`/payments/${id}/receipt`, { responseType: 'blob' });
      const contentType = String(res.headers['content-type'] || '');
      if (!contentType.includes('pdf') && !contentType.includes('octet-stream')) {
        const text = await res.data.text?.() || '';
        if (text.includes('message') || text.includes('Error')) {
          throw new Error('Receipt failed');
        }
      }
      const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const opened = window.open(url, '_blank', 'noopener,noreferrer');
      if (!opened) {
        const a = document.createElement('a');
        a.href = url;
        a.download = `receipt-${id}.pdf`;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Could not open receipt PDF';
      // Blob error bodies are not JSON — show generic / status hint
      if (err.response?.status === 400) setError('Receipt available only for paid payments');
      else if (err.response?.status === 404) setError('Payment not found');
      else setError(typeof msg === 'string' ? msg : 'Could not open receipt PDF');
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.post('/payments', {
        student: form.student,
        amount: Number(form.amount),
        month: Number(form.month),
        year: Number(form.year),
        dueDate: form.dueDate,
        method: form.method,
      });
      setForm({
        student: '',
        amount: '',
        month: String(now.getMonth() + 1),
        year: String(now.getFullYear()),
        dueDate: endOfMonthIso(now.getFullYear(), now.getMonth() + 1),
        method: 'UPI',
      });
      setShowForm(false);
      toastSuccess('Fee record created');
      setMessage('Fee record created');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create payment record');
    }
  }

  async function runBulk() {
    if (!bulkConfirm) return;
    setBulkBusy(true);
    setError('');
    try {
      if (bulkConfirm.type === 'paid') {
        const res = await api.post('/payments/bulk-mark-paid', {
          ids: selected,
          method: 'UPI',
        });
        toastSuccess(`Marked ${res.data.marked} paid`);
      } else {
        const res = await api.post('/payments/bulk-remind', { ids: selected });
        toastSuccess(`Reminders sent for ${res.data.reminded}`);
      }
      setSelected([]);
      setBulkConfirm(null);
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Bulk action failed');
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="page-title">Payments</h1>
          <p className="mt-1 text-sm text-slate-500">
            Collect fees, send UPI links, family billing, and download receipts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowUpiSettings((v) => !v)}
            className="btn btn-secondary"
          >
            {feeSettings.managed ? 'UPI & GST' : feeSettings.upiId ? 'Edit UPI' : 'Set UPI ID'}
          </button>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="btn btn-primary"
          >
            {showForm ? 'Cancel' : 'Collect fee'}
          </button>
        </div>
      </div>

      {showUpiSettings ? (
        <form
          onSubmit={saveUpiSettings}
          className="card grid gap-3 p-4 sm:grid-cols-3"
        >
          {feeSettings.managed ? (
            <>
              <ReadOnly label="Centre UPI ID" value={feeSettings.upiId || 'Not set up yet'} />
              <ReadOnly label="Payee name" value={feeSettings.payeeName || '—'} />
            </>
          ) : (
            <>
              <Field
                label="Centre UPI ID"
                value={feeSettings.upiId}
                onChange={(v) => setFeeSettings({ ...feeSettings, upiId: v })}
                required
              />
              <Field
                label="Payee name"
                value={feeSettings.payeeName}
                onChange={(v) => setFeeSettings({ ...feeSettings, payeeName: v })}
              />
            </>
          )}
          <Field
            label="GSTIN (optional)"
            value={feeSettings.gstin}
            onChange={(v) => setFeeSettings({ ...feeSettings, gstin: v })}
          />
          <Field
            label="GST % in fee (0 if none)"
            type="number"
            value={feeSettings.gstRate}
            onChange={(v) => setFeeSettings({ ...feeSettings, gstRate: v })}
          />
          <div className="flex items-end gap-2">
            <button type="submit" className="btn btn-primary">
              Save
            </button>
            <button
              type="button"
              onClick={() => setShowUpiSettings(false)}
              className="btn btn-secondary"
            >
              Close
            </button>
          </div>
          <p className="col-span-full text-xs text-slate-500">
            {feeSettings.managed
              ? 'The UPI account is set up by UrbanCode. Contact support to change it.'
              : 'Example: centre@oksbi — used in WhatsApp/SMS UPI deep-links for parents.'}
          </p>
        </form>
      ) : null}

      <div className="flex gap-1 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setView('list')}
          className={`px-3 py-2 text-sm font-medium ${
            view === 'list' ? 'border-b-2 border-brand-600 text-slate-900' : 'text-slate-500'
          }`}
        >
          Fee list
        </button>
        <button
          type="button"
          onClick={() => setView('family')}
          className={`px-3 py-2 text-sm font-medium ${
            view === 'family' ? 'border-b-2 border-brand-600 text-slate-900' : 'text-slate-500'
          }`}
        >
          Family dues
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Collected" value={formatMoney(summary.collected, user?.currencyLocale)} />
        <SummaryCard label="Pending" value={formatMoney(summary.pending, user?.currencyLocale)} />
        <SummaryCard label="Overdue" value={String(summary.overdue)} hint={`${summary.count} shown`} />
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6"
        >
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Student</label>
            <select
              required
              value={form.student}
              onChange={(e) => onStudentPick(e.target.value)}
              className="input w-full"
            >
              <option value="">Select...</option>
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                  {s.monthlyFee != null ? ` · ${formatMoney(s.monthlyFee, user?.currencyLocale)}` : ''}
                </option>
              ))}
            </select>
          </div>
          <Field label="Amount" type="number" value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} required />
          <Field
            label="Month"
            type="number"
            value={form.month}
            onChange={(v) => {
              const month = v;
              const year = Number(form.year) || now.getFullYear();
              setForm({
                ...form,
                month,
                dueDate: endOfMonthIso(year, Number(month) || 1),
              });
            }}
            required
          />
          <Field label="Year" type="number" value={form.year} onChange={(v) => setForm({ ...form, year: v })} required />
          <Field label="Due date" type="date" value={form.dueDate} onChange={(v) => setForm({ ...form, dueDate: v })} required />
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Method</label>
            <select
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value })}
              className="input w-full"
            >
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-full">
            <button
              type="submit"
              className="btn btn-primary"
            >
              Save fee record
            </button>
          </div>
        </form>
      )}

      {view === 'list' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="input w-full max-w-xs"
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
            </select>
            {selected.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setBulkConfirm({ type: 'remind', count: selected.length })}
                  className="btn btn-soft-amber"
                >
                  Remind + UPI ({selected.length})
                </button>
                <button
                  type="button"
                  onClick={() => setBulkConfirm({ type: 'paid', count: selected.length })}
                  className="btn btn-soft-green"
                >
                  Mark selected paid
                </button>
              </>
            ) : null}
          </div>

          {!loading && payments.length === 0 ? (
            <EmptyState
              title="No payment records"
              description="Create a fee record, or wait for the monthly fee job to generate them."
              actionLabel="Collect fee"
              onAction={() => setShowForm(true)}
            />
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-4 py-2">
                      <input
                        type="checkbox"
                        aria-label="Select unpaid"
                        checked={unpaidIds.length > 0 && selected.length === unpaidIds.length}
                        onChange={toggleSelectAllUnpaid}
                      />
                    </th>
                    <th className="px-4 py-2">Student</th>
                    <th className="px-4 py-2">Period</th>
                    <th className="px-4 py-2">Amount</th>
                    <th className="px-4 py-2">Status</th>
                    <th className="px-4 py-2">Due date</th>
                    <th className="px-4 py-2">Collect</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id} className="border-t border-slate-100">
                      <td className="px-4 py-2">
                        {p.status !== 'paid' ? (
                          <input
                            type="checkbox"
                            aria-label={`Select ${p.student?.name || 'payment'}`}
                            checked={selected.includes(p._id)}
                            onChange={() => toggleSelect(p._id)}
                          />
                        ) : null}
                      </td>
                      <td className="px-4 py-2 font-medium text-slate-900">{p.student?.name || 'Unknown'}</td>
                      <td className="px-4 py-2">
                        {p.month}/{p.year}
                      </td>
                      <td className="px-4 py-2">{formatMoney(p.amount, user?.currencyLocale)}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            p.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : p.status === 'overdue'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-2">{new Date(p.dueDate).toLocaleDateString()}</td>
                      <td className="px-4 py-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {p.status !== 'paid' && (
                            <>
                              <select
                                value={payMethod[p._id] || 'UPI'}
                                onChange={(e) => setPayMethod({ ...payMethod, [p._id]: e.target.value })}
                                className="input input-sm"
                              >
                                {METHODS.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={() => handleMarkPaid(p._id)}
                                className="btn btn-success btn-sm"
                              >
                                Mark paid
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const raw = window.prompt('Partial amount received');
                                  const amount = Number(raw);
                                  if (!amount) return;
                                  try {
                                    await api.patch(`/payments/${p._id}/partial`, { amount });
                                    toastSuccess('Partial payment recorded');
                                    window.location.reload();
                                  } catch (err) {
                                    toastError(err.response?.data?.message || 'Could not record partial payment');
                                  }
                                }}
                                className="btn btn-soft-amber btn-sm"
                              >
                                Partial
                              </button>
                              <button
                                type="button"
                                disabled={linkBusy === p._id}
                                onClick={() => sendPayLink(p._id)}
                                className="btn btn-soft-sky btn-sm"
                              >
                                {linkBusy === p._id ? '…' : 'Send UPI'}
                              </button>
                            </>
                          )}
                          {p.status === 'paid' && (
                            <button
                              onClick={() => openReceipt(p._id)}
                              className="btn btn-secondary btn-sm"
                            >
                              Receipt PDF
                            </button>
                          )}
                          {isWorkspaceAdmin(user) ? (
                            <IconButton
                              label={`Delete fee record of ${p.student?.name || 'student'}`}
                              tone="danger"
                              onClick={() => setDeleting(p)}
                            >
                              <TrashIcon className="h-4 w-4" />
                            </IconButton>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">
            Families grouped by shared parent phone / email. Mark all siblings paid in one tap.
          </p>
          {familyLoading ? (
            <p className="text-sm text-slate-500">Loading family dues…</p>
          ) : families.length === 0 ? (
            <EmptyState title="No family dues" description="No unpaid fees grouped by parent contact." />
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="table-head">
                  <tr>
                    <th className="px-4 py-2">Family</th>
                    <th className="px-4 py-2">Children</th>
                    <th className="px-4 py-2">Due</th>
                    <th className="px-4 py-2">Records</th>
                    <th className="px-4 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {families.map((f) => (
                    <tr key={f.familyKey} className="border-t border-slate-100">
                      <td className="px-4 py-2">
                        <p className="font-medium text-slate-900">{f.label}</p>
                        <p className="text-xs text-slate-500">{f.parentPhone || f.parentEmail || '—'}</p>
                      </td>
                      <td className="px-4 py-2 text-slate-700">
                        {(f.students || []).map((s) => s.name).join(', ')}
                      </td>
                      <td className="px-4 py-2 font-medium">
                        {formatMoney(f.totalDue, user?.currencyLocale)}
                        {f.overdueCount ? (
                          <span className="ml-1 text-xs text-rose-600">{f.overdueCount} overdue</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2">{f.paymentCount}</td>
                      <td className="px-4 py-2">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => remindFamily(f)}
                            className="btn btn-soft-amber btn-sm"
                          >
                            Remind + UPI
                          </button>
                          <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => markFamilyPaid(f)}
                            className="btn btn-success btn-sm"
                          >
                            Mark all paid
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(bulkConfirm)}
        title={bulkConfirm?.type === 'paid' ? 'Mark selected as paid?' : 'Send fee reminders?'}
        message={
          bulkConfirm?.type === 'paid'
            ? `Mark ${bulkConfirm?.count || 0} fee record(s) as paid and email receipts where possible.`
            : `Send reminders (email + WhatsApp UPI link when configured) for ${bulkConfirm?.count || 0} unpaid fee(s).`
        }
        confirmLabel={bulkConfirm?.type === 'paid' ? 'Mark paid' : 'Send reminders'}
        busy={bulkBusy}
        onClose={() => (!bulkBusy ? setBulkConfirm(null) : null)}
        onConfirm={runBulk}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete fee record?"
        message={
          deleting
            ? `${deleting.student?.name || 'Student'} · ${deleting.month}/${deleting.year} · ${formatMoney(
                deleting.amount,
                user?.currencyLocale
              )} (${deleting.status}) will be deleted permanently.${
                deleting.status === 'paid' || deleting.paidAmount > 0
                  ? ' Money was already recorded on it, so your collected total will go down.'
                  : ''
              }`
            : ''
        }
        busy={deleteBusy}
        onClose={() => setDeleting(null)}
        onConfirm={deletePayment}
      />
    </div>
  );
}

function SummaryCard({ label, value, hint }) {
  return (
    <div className="card px-4 py-3">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-1 font-display text-xl font-semibold text-slate-900">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

function ReadOnly({ label, value }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-slate-600">{label}</p>
      <p className="break-words py-2 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', required = false }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="input w-full"
      />
    </div>
  );
}
