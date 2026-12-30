import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { toastError, toastSuccess } from '../utils/toast';
import PageHeader from '../components/PageHeader';
import AddDialog, { FormField } from '../components/AddDialog';
import EmptyState from '../components/EmptyState';
import { confirmAction } from '../components/confirmAction';
import { IconButton, TrashIcon } from '../components/icons';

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
      <PageHeader title={tabMeta?.label || 'Ops'} />

      {tab === 'consent' ? (
        <div className="space-y-4">
          <AddDialog
            label="New consent form"
            submitLabel="Create form"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/consent-forms', consentForm);
                setConsentForm({ title: '', body: '' });
                toastSuccess('Consent form created');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
                return false;
              }
            }}
          >
            <FormField label="Form title *">
              <input
                required
                value={consentForm.title}
                onChange={(e) => setConsentForm({ ...consentForm, title: e.target.value })}
                placeholder="Form title e.g. Photo consent"
                className="input"
              />
            </FormField>
            <FormField label="Consent text parents will sign *" wide>
              <textarea
                required
                rows={4}
                value={consentForm.body}
                onChange={(e) => setConsentForm({ ...consentForm, body: e.target.value })}
                className="input"
              />
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {forms.map((f) => (
              <li key={f.id} className="list-row text-sm">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-semibold text-slate-900">{f.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{f.signatureCount || 0} signature(s)</p>
                    <a
                      href={f.publicUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-brand-700 underline"
                    >
                      {f.publicUrl}
                    </a>
                  </div>
                  <IconButton
                    label="Delete"
                    tone="danger"

                    onClick={async () => {
                      if (!(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' })))
                        return;
                      await api.delete(`/ops/consent-forms/${f.id}`);
                      load();
                    }}
                  >
                    <TrashIcon />
                  </IconButton>
                </div>
              </li>
            ))}
            {forms.length === 0 ? (
              <li>
                <EmptyState
                  title="No consent forms yet"
                  description="Create a form and share its link with parents to sign."
                />
              </li>
            ) : null}
          </ul>
          {signatures.length > 0 ? (
            <div className="card p-4">
              <p className="section-title">Recent signatures</p>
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
          <AddDialog
            label="Add note"
            title="Add progress note"
            submitLabel="Add note"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/progress-notes', noteForm);
                setNoteForm({ studentId: '', body: '', visibility: 'parent' });
                toastSuccess('Note saved');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
                return false;
              }
            }}
          >
            <FormField label="Student *">
              <select
                required
                value={noteForm.studentId}
                onChange={(e) => setNoteForm({ ...noteForm, studentId: e.target.value })}
                className="input"
              >
                <option value="">Select student</option>
                {students.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Progress note *" wide>
              <textarea
                required
                rows={3}
                value={noteForm.body}
                onChange={(e) => setNoteForm({ ...noteForm, body: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Who can see it">
              <select
                value={noteForm.visibility}
                onChange={(e) => setNoteForm({ ...noteForm, visibility: e.target.value })}
                className="input"
              >
                <option value="parent">Visible to parent</option>
                <option value="staff">Staff only</option>
              </select>
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {notes.map((n) => (
              <li key={n.id} className="list-row text-sm">
                <div className="flex justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-semibold text-slate-900">{n.studentName}</p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-600">{n.body}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {n.visibility} · {n.createdBy} ·{' '}
                      {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                    </p>
                  </div>
                  <IconButton
                    label="Delete"
                    tone="danger"

                    onClick={async () => {
                      if (!(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' })))
                        return;
                      await api.delete(`/ops/progress-notes/${n.id}`);
                      load();
                    }}
                  >
                    <TrashIcon />
                  </IconButton>
                </div>
              </li>
            ))}
            {notes.length === 0 ? (
              <li>
                <EmptyState
                  title="No progress notes yet"
                  description="Write how a student is doing and choose who can read it."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {tab === 'transport' ? (
        <div className="space-y-4">
          <AddDialog
            label="Add route"
            submitLabel="Save route"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/transport', { ...routeForm, fee: Number(routeForm.fee) || 0 });
                setRouteForm({ name: '', vehicle: '', driverName: '', driverPhone: '', stops: '', fee: '' });
                toastSuccess('Route saved');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
                return false;
              }
            }}
          >
            <FormField label="Route name *">
              <input
                required
                value={routeForm.name}
                onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Vehicle">
              <input
                value={routeForm.vehicle}
                onChange={(e) => setRouteForm({ ...routeForm, vehicle: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Driver name">
              <input
                value={routeForm.driverName}
                onChange={(e) => setRouteForm({ ...routeForm, driverName: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Driver phone">
              <input
                value={routeForm.driverPhone}
                onChange={(e) => setRouteForm({ ...routeForm, driverPhone: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Stops" wide>
              <input
                value={routeForm.stops}
                onChange={(e) => setRouteForm({ ...routeForm, stops: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Monthly fee (₹)">
              <input
                type="number"
                value={routeForm.fee}
                onChange={(e) => setRouteForm({ ...routeForm, fee: e.target.value })}
                placeholder="Monthly fee"
                className="input"
              />
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {routes.map((r) => (
              <li key={r.id} className="flex items-center justify-between list-row text-sm">
                <div>
                  <p className="text-[15px] font-semibold text-slate-900">{r.name}</p>
                  <p className="text-xs text-slate-500">
                    {r.driverName || '—'} · {r.vehicle || '—'} · ₹{Number(r.fee || 0).toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-slate-400">{r.stops}</p>
                </div>
                <IconButton
                  label="Delete"
                  tone="danger"

                  onClick={async () => {
                    if (!(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' })))
                      return;
                    await api.delete(`/ops/transport/${r.id}`);
                    load();
                  }}
                >
                  <TrashIcon />
                </IconButton>
              </li>
            ))}
            {routes.length === 0 ? (
              <li>
                <EmptyState
                  title="No transport routes yet"
                  description="Add a route with its vehicle, driver and stops."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {tab === 'inventory' ? (
        <div className="space-y-4">
          <AddDialog
            label="Add item"
            title="Add inventory item"
            submitLabel="Save item"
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
                return false;
              }
            }}
          >
            <FormField label="Item name *">
              <input
                required
                value={invForm.name}
                onChange={(e) => setInvForm({ ...invForm, name: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="SKU">
              <input
                value={invForm.sku}
                onChange={(e) => setInvForm({ ...invForm, sku: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Quantity">
              <input
                type="number"
                value={invForm.qty}
                onChange={(e) => setInvForm({ ...invForm, qty: e.target.value })}
                placeholder="Qty"
                className="input"
              />
            </FormField>
            <FormField label="Unit">
              <input
                value={invForm.unit}
                onChange={(e) => setInvForm({ ...invForm, unit: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Reorder at">
              <input
                type="number"
                value={invForm.reorderAt}
                onChange={(e) => setInvForm({ ...invForm, reorderAt: e.target.value })}
                className="input"
              />
            </FormField>
          </AddDialog>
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
                  <p className="text-[15px] font-semibold text-slate-900">{i.name}</p>
                  <p className="text-xs text-slate-500">
                    {i.sku || '—'} · {i.qty} {i.unit}
                    {i.reorderAt ? ` · reorder ≤ ${i.reorderAt}` : ''}
                  </p>
                </div>
                <IconButton
                  label="Delete"
                  tone="danger"

                  onClick={async () => {
                    if (!(await confirmAction({ title: 'Delete', message: 'This cannot be undone.' })))
                      return;
                    await api.delete(`/ops/inventory/${i.id}`);
                    load();
                  }}
                >
                  <TrashIcon />
                </IconButton>
              </li>
            ))}
            {inventory.length === 0 ? (
              <li>
                <EmptyState
                  title="No items yet"
                  description="Track books and uniforms, and get a low-stock warning."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {tab === 'lost' ? (
        <div className="space-y-4">
          <AddDialog
            label="Log item"
            title="Log lost or found item"
            submitLabel="Log item"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/ops/lost-found', lostForm);
                setLostForm({ title: '', kind: 'found', location: '', note: '' });
                toastSuccess('Logged');
                load();
              } catch (err) {
                toastError(err.response?.data?.message || 'Failed');
                return false;
              }
            }}
          >
            <FormField label="Item *">
              <input
                required
                value={lostForm.title}
                onChange={(e) => setLostForm({ ...lostForm, title: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Type">
              <select
                value={lostForm.kind}
                onChange={(e) => setLostForm({ ...lostForm, kind: e.target.value })}
                className="input"
              >
                <option value="found">Found</option>
                <option value="lost">Lost</option>
              </select>
            </FormField>
            <FormField label="Location">
              <input
                value={lostForm.location}
                onChange={(e) => setLostForm({ ...lostForm, location: e.target.value })}
                className="input"
              />
            </FormField>
            <FormField label="Note">
              <input
                value={lostForm.note}
                onChange={(e) => setLostForm({ ...lostForm, note: e.target.value })}
                className="input"
              />
            </FormField>
          </AddDialog>
          <ul className="space-y-2">
            {lost.map((i) => (
              <li key={i.id} className="flex items-center justify-between list-row text-sm">
                <div>
                  <p className="text-[15px] font-semibold text-slate-900">
                    [{i.kind}] {i.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {i.location || '—'} · {i.status}
                  </p>
                </div>
                {i.status === 'open' ? (
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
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
            {lost.length === 0 ? (
              <li>
                <EmptyState
                  title="Nothing logged"
                  description="Log lost or found items so staff can return them."
                />
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
