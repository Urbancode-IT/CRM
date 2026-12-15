import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { toastError, toastSuccess } from '../utils/toast';

const TABS = [
  { id: 'consent', label: 'Consent forms' },
  { id: 'notes', label: 'Progress notes' },
  { id: 'transport', label: 'Transport' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'lost', label: 'Lost & found' },
];

const TAB_IDS = new Set(TABS.map((t) => t.id));

export default function OpsExtrasPage() {
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = TAB_IDS.has(tabParam) ? tabParam : 'consent';
  const [forms, setForms] = useState([]);
  const [signatures, setSignatures] = useState([]);
  const [notes, setNotes] = useState([]);
  const [students, setStudents] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [lost, setLost] = useState([]);
  const [consentForm, setConsentForm] = useState({ title: '', body: '' });
  const [noteForm, setNoteForm] = useState({ studentId: '', body: '', visibility: 'parent' });
  const [routeForm, setRouteForm] = useState({
    name: '',
    vehicle: '',
    driverName: '',
    driverPhone: '',
    stops: '',
    fee: '',
  });
  const [invForm, setInvForm] = useState({ name: '', sku: '', qty: '', unit: 'pcs', reorderAt: '' });
  const [lostForm, setLostForm] = useState({ title: '', kind: 'found', location: '', note: '' });

  function load() {
    if (tab === 'consent') {
      api.get('/ops/consent-forms').then((r) => setForms(r.data.forms || []));
      api.get('/ops/consent-signatures').then((r) => setSignatures(r.data.signatures || []));
    } else if (tab === 'notes') {
      api.get('/ops/progress-notes').then((r) => setNotes(r.data.notes || []));
      api.get('/students', { params: { status: 'active', limit: 100 } }).then((r) => {
        const data = r.data;
        setStudents(Array.isArray(data) ? data : data.items || []);
      });
    } else if (tab === 'transport') {
      api.get('/ops/transport').then((r) => setRoutes(r.data.routes || []));
    } else if (tab === 'inventory') {
      api.get('/ops/inventory').then((r) => setInventory(r.data.items || []));
    } else if (tab === 'lost') {
      api.get('/ops/lost-found').then((r) => setLost(r.data.items || []));
    }
  }

  useEffect(load, [tab]);

  const tabMeta = TABS.find((t) => t.id === tab);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-display text-xl font-semibold text-slate-900">
          {tabMeta?.label || 'Ops'}
        </h1>
      </div>

      {tab === 'consent' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/consent-forms', consentForm);
                setConsentForm({ title: '', body: '' });
                toastSuccess('Consent form created');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4"
          >
            <input
              required
              value={consentForm.title}
              onChange={(e) => setConsentForm({ ...consentForm, title: e.target.value })}
              placeholder="Form title e.g. Photo consent"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={4}
              value={consentForm.body}
              onChange={(e) => setConsentForm({ ...consentForm, body: e.target.value })}
              placeholder="Consent text parents will sign"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Create form
            </button>
          </form>
          <ul className="space-y-2">
            {forms.map((f) => (
              <li key={f.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="font-medium">{f.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{f.signatureCount || 0} signature(s)</p>
                    <a href={f.publicUrl} target="_blank" rel="noreferrer" className="text-xs text-brand-700 underline">
                      {f.publicUrl}
                    </a>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-rose-600"
                    onClick={async () => {
                      await api.delete(`/ops/consent-forms/${f.id}`);
                      load();
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {signatures.length > 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase text-slate-400">Recent signatures</p>
              <ul className="mt-2 space-y-1 text-sm">
                {signatures.slice(0, 15).map((s) => (
                  <li key={s.id} className="flex justify-between border-b border-slate-50 py-1">
                    <span>
                      {s.signerName} · {s.formTitle}
                    </span>
                    <span className="text-xs text-slate-400">
                      {s.signedAt ? new Date(s.signedAt).toLocaleDateString() : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'notes' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/progress-notes', noteForm);
                setNoteForm({ studentId: '', body: '', visibility: 'parent' });
                toastSuccess('Note saved');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4"
          >
            <select
              required
              value={noteForm.studentId}
              onChange={(e) => setNoteForm({ ...noteForm, studentId: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Select student</option>
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
            <textarea
              required
              rows={3}
              value={noteForm.body}
              onChange={(e) => setNoteForm({ ...noteForm, body: e.target.value })}
              placeholder="Progress note"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={noteForm.visibility}
              onChange={(e) => setNoteForm({ ...noteForm, visibility: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="parent">Visible to parent</option>
              <option value="staff">Staff only</option>
            </select>
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Add note
            </button>
          </form>
          <ul className="space-y-2">
            {notes.map((n) => (
              <li key={n.id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="font-medium">{n.studentName}</p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-600">{n.body}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {n.visibility} · {n.createdBy} ·{' '}
                      {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-rose-600"
                    onClick={async () => {
                      await api.delete(`/ops/progress-notes/${n.id}`);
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

      {tab === 'transport' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/transport', { ...routeForm, fee: Number(routeForm.fee) || 0 });
                setRouteForm({ name: '', vehicle: '', driverName: '', driverPhone: '', stops: '', fee: '' });
                toastSuccess('Route saved');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2"
          >
            <input
              required
              value={routeForm.name}
              onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
              placeholder="Route name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={routeForm.vehicle}
              onChange={(e) => setRouteForm({ ...routeForm, vehicle: e.target.value })}
              placeholder="Vehicle"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={routeForm.driverName}
              onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })}
              placeholder="Driver name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={routeForm.driverPhone}
              onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })}
              placeholder="Driver phone"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={routeForm.stops}
              onChange={(e) => setRouteForm({ ...routeForm, stops: e.target.value })}
              placeholder="Stops"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm md:col-span-2"
            />
            <input
              type="number"
              value={routeForm.fee}
              onChange={(e) => setRouteForm({ ...routeForm, fee: e.target.value })}
              placeholder="Monthly fee"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Save route
            </button>
          </form>
          <ul className="space-y-2">
            {routes.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">{r.name}</p>
                  <p className="text-xs text-slate-500">
                    {r.driverName || '—'} · {r.vehicle || '—'} · ₹{Number(r.fee || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-slate-400">{r.stops}</p>
                </div>
                <button
                  type="button"
                  className="text-xs text-rose-600"
                  onClick={async () => {
                    await api.delete(`/ops/transport/${r.id}`);
                    load();
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === 'inventory' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/inventory', {
                  ...invForm,
                  qty: Number(invForm.qty) || 0,
                  reorderAt: Number(invForm.reorderAt) || 0,
                });
                setInvForm({ name: '', sku: '', qty: '', unit: 'pcs', reorderAt: '' });
                toastSuccess('Item saved');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3"
          >
            <input
              required
              value={invForm.name}
              onChange={(e) => setInvForm({ ...invForm, name: e.target.value })}
              placeholder="Item name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={invForm.sku}
              onChange={(e) => setInvForm({ ...invForm, sku: e.target.value })}
              placeholder="SKU"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={invForm.qty}
              onChange={(e) => setInvForm({ ...invForm, qty: e.target.value })}
              placeholder="Qty"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={invForm.unit}
              onChange={(e) => setInvForm({ ...invForm, unit: e.target.value })}
              placeholder="Unit"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={invForm.reorderAt}
              onChange={(e) => setInvForm({ ...invForm, reorderAt: e.target.value })}
              placeholder="Reorder at"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Save item
            </button>
          </form>
          <ul className="space-y-2">
            {inventory.map((i) => (
              <li
                key={i.id}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
                  i.reorderAt > 0 && i.qty <= i.reorderAt
                    ? 'border-amber-200 bg-amber-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <p className="font-medium">{i.name}</p>
                  <p className="text-xs text-slate-500">
                    {i.sku || '—'} · {i.qty} {i.unit}
                    {i.reorderAt ? ` · reorder ≤ ${i.reorderAt}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className="text-xs text-rose-600"
                  onClick={async () => {
                    await api.delete(`/ops/inventory/${i.id}`);
                    load();
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === 'lost' ? (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/lost-found', lostForm);
                setLostForm({ title: '', kind: 'found', location: '', note: '' });
                toastSuccess('Logged');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
              }
            }}
            className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2"
          >
            <input
              required
              value={lostForm.title}
              onChange={(e) => setLostForm({ ...lostForm, title: e.target.value })}
              placeholder="Item"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <select
              value={lostForm.kind}
              onChange={(e) => setLostForm({ ...lostForm, kind: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="found">Found</option>
              <option value="lost">Lost</option>
            </select>
            <input
              value={lostForm.location}
              onChange={(e) => setLostForm({ ...lostForm, location: e.target.value })}
              placeholder="Location"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              value={lostForm.note}
              onChange={(e) => setLostForm({ ...lostForm, note: e.target.value })}
              placeholder="Note"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="w-fit rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Log item
            </button>
          </form>
          <ul className="space-y-2">
            {lost.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    [{i.kind}] {i.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {i.location || '—'} · {i.status}
                  </p>
                </div>
                {i.status === 'open' ? (
                  <button
                    type="button"
                    className="rounded bg-emerald-600 px-2 py-1 text-xs text-white"
                    onClick={async () => {
                      await api.patch(`/ops/lost-found/${i.id}`, { status: 'closed' });
                      load();
                    }}
                  >
                    Close
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
