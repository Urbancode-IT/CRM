import PageHeader from '../PageHeader';
import StatusBadge from '../StatusBadge';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function Field({ label, children, className = '', hint }) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

function inputClass() {
  return 'input w-full';
}

function CardShell({ children, className = '' }) {
  return <div className={`card p-5 sm:p-6 ${className}`}>{children}</div>;
}

function Panel({ title, subtitle, actions, children }) {
  return (
    <div className="space-y-4">
      <PageHeader title={title} subtitle={subtitle} icon="settings">
        {actions}
      </PageHeader>
      {children}
    </div>
  );
}

function Switch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-brand-600' : 'bg-slate-300'}`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
          checked ? 'left-5' : 'left-0.5'
        }`}
      />
    </button>
  );
}

function ToggleRow({ label, hint, checked, onChange, night }) {
  return (
    <div
      className={`flex items-start justify-between gap-4 rounded-xl border px-4 py-3 ${
        night ? 'border-white/10' : 'border-slate-200'
      }`}
    >
      <span>
        <span className={`block text-sm font-medium ${night ? 'text-slate-100' : 'text-slate-900'}`}>
          {label}
        </span>
        {hint ? (
          <span className={`mt-0.5 block text-xs ${night ? 'text-slate-400' : 'text-slate-500'}`}>
            {hint}
          </span>
        ) : null}
      </span>
      <Switch checked={checked} onChange={onChange} />
    </div>
  );
}

function SaveBar({ dirty, saving, saved, onSave, onReset }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {saved ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          Saved
        </span>
      ) : null}
      {dirty ? (
        <button type="button" onClick={onReset} className="btn btn-secondary">
          Reset
        </button>
      ) : null}
      <button type="button" disabled={!dirty || saving} onClick={onSave} className="btn btn-primary">
        {saving ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}

export function RolesPanel({
  overview,
  form,
  setForm,
  markDirty,
  dirty,
  saving,
  savedFlash,
  hydrate,
  savePatch,
  night,
}) {
  const text = night ? 'text-slate-100' : 'text-slate-900';
  const muted = night ? 'text-slate-400' : 'text-slate-500';
  if (!form || !overview?.rolePermissions) return null;
  const { catalog, roles } = overview.rolePermissions;

  return (
    <Panel
      title="Roles & permissions"
      subtitle="Control what each role can do in this workspace."
      night={night}
      actions={
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={savedFlash}
          onReset={() => hydrate(overview)}
          onSave={() => savePatch({ settings: { rolePermissions: form } })}
        />
      }
    >
      <CardShell night={night} className="overflow-x-auto p-0 sm:p-0">
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr
              className={`border-b text-xs ${night ? 'border-white/10 text-slate-400' : 'border-slate-100 text-slate-500'}`}
            >
              <th className="px-4 py-3 font-semibold">Permission</th>
              {roles.map((r) => (
                <th key={r} className="px-3 py-3 font-semibold capitalize">
                  {r}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {catalog.map((p) => (
              <tr key={p.key} className={night ? 'border-b border-white/5' : 'border-b border-slate-50'}>
                <td className="px-4 py-3">
                  <p className={`font-medium ${text}`}>{p.label}</p>
                  <p className={`text-xs ${muted}`}>{p.description}</p>
                </td>
                {roles.map((r) => (
                  <td key={r} className="px-3 py-3">
                    <input
                      type="checkbox"
                      disabled={r === 'owner'}
                      checked={Boolean(form[r]?.[p.key])}
                      onChange={(e) =>
                        markDirty(() =>
                          setForm({
                            ...form,
                            [r]: { ...form[r], [p.key]: e.target.checked },
                          })
                        )
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </CardShell>
    </Panel>
  );
}

export function BranchesPanel({
  overview,
  form,
  setForm,
  markDirty,
  dirty,
  saving,
  savedFlash,
  hydrate,
  savePatch,
  night,
}) {
  const text = night ? 'text-slate-100' : 'text-slate-900';
  const muted = night ? 'text-slate-400' : 'text-slate-500';
  const [draft, setDraft] = useState({ name: '', code: '', address: '', phone: '' });
  if (!form) return null;

  return (
    <Panel
      title="Centre branches"
      subtitle="Multi-location centres under one workspace. Mark one as primary."
      night={night}
      actions={
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={savedFlash}
          onReset={() => hydrate(overview)}
          onSave={() => savePatch({ settings: { branches: form } })}
        />
      }
    >
      <CardShell night={night} className="mb-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr_1fr_auto]">
          <input
            className={inputClass(night)}
            placeholder="Branch name"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
          <input
            className={inputClass(night)}
            placeholder="Code"
            value={draft.code}
            onChange={(e) => setDraft({ ...draft, code: e.target.value })}
          />
          <input
            className={inputClass(night)}
            placeholder="Address"
            value={draft.address}
            onChange={(e) => setDraft({ ...draft, address: e.target.value })}
          />
          <input
            className={inputClass(night)}
            placeholder="Phone"
            value={draft.phone}
            onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!draft.name.trim()) return;
              markDirty(() =>
                setForm([
                  ...form,
                  {
                    id: `branch_${Date.now()}`,
                    ...draft,
                    name: draft.name.trim(),
                    isPrimary: form.length === 0,
                    status: 'active',
                  },
                ])
              );
              setDraft({ name: '', code: '', address: '', phone: '' });
            }}
          >
            Add
          </button>
        </div>
      </CardShell>
      <div className="space-y-2">
        {form.map((b, idx) => (
          <CardShell key={b.id} night={night}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className={`font-semibold ${text}`}>
                  {b.name} {b.isPrimary ? <span className="text-xs text-brand-600">(Primary)</span> : null}
                </p>
                <p className={`text-xs ${muted}`}>
                  {[b.code, b.phone, b.address].filter(Boolean).join(' · ') || 'No details'}
                </p>
              </div>
              <div className="flex gap-2">
                {!b.isPrimary ? (
                  <button
                    type="button"
                    className="text-xs font-medium text-brand-600"
                    onClick={() =>
                      markDirty(() => setForm(form.map((x, i) => ({ ...x, isPrimary: i === idx }))))
                    }
                  >
                    Make primary
                  </button>
                ) : null}
                <button
                  type="button"
                  className="link-danger"
                  onClick={() => markDirty(() => setForm(form.filter((_, i) => i !== idx)))}
                >
                  Remove
                </button>
              </div>
            </div>
          </CardShell>
        ))}
        {!form.length ? (
          <p className={`text-sm ${muted}`}>No branches yet — add your first centre location.</p>
        ) : null}
      </div>
    </Panel>
  );
}

export function ReceiptTemplatePanel({
  overview,
  form,
  setForm,
  brandForm,
  markDirty,
  dirty,
  saving,
  savedFlash,
  hydrate,
  savePatch,
  night,
  colors,
}) {
  const text = night ? 'text-slate-100' : 'text-slate-900';
  const muted = night ? 'text-slate-400' : 'text-slate-500';
  if (!form) return null;

  return (
    <Panel
      title="Receipt / invoice template"
      subtitle="What appears on fee receipts. Brand fields come from Brand & company."
      night={night}
      actions={
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={savedFlash}
          onReset={() => hydrate(overview)}
          onSave={() => savePatch({ settings: { receiptTemplate: form } })}
        />
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <ToggleRow
            label="Show logo"
            checked={form.showLogo}
            night={night}
            onChange={(v) => markDirty(() => setForm({ ...form, showLogo: v }))}
          />
          <ToggleRow
            label="Show GSTIN"
            checked={form.showGstin}
            night={night}
            onChange={(v) => markDirty(() => setForm({ ...form, showGstin: v }))}
          />
          <ToggleRow
            label="Show address"
            checked={form.showAddress}
            night={night}
            onChange={(v) => markDirty(() => setForm({ ...form, showAddress: v }))}
          />
          <ToggleRow
            label="Show footer"
            checked={form.showFooter}
            night={night}
            onChange={(v) => markDirty(() => setForm({ ...form, showFooter: v }))}
          />
          <Field label="Title">
            <input
              className={inputClass(night)}
              value={form.title}
              onChange={(e) => markDirty(() => setForm({ ...form, title: e.target.value }))}
            />
          </Field>
          <Field label="Paper size">
            <select
              className={inputClass(night)}
              value={form.paperSize}
              onChange={(e) => markDirty(() => setForm({ ...form, paperSize: e.target.value }))}
            >
              <option value="A4">A4</option>
              <option value="A5">A5</option>
            </select>
          </Field>
        </div>
        <CardShell night={night}>
          <p className={`mb-3 text-xs font-semibold ${muted}`}>Preview</p>
          <div className="card border-dashed p-4 text-slate-900">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              {form.showLogo ? (
                brandForm?.logoUrl ? (
                  <img src={brandForm.logoUrl} alt="" className="h-10 w-10 rounded object-cover" />
                ) : (
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded text-sm font-bold text-white"
                    style={{ backgroundColor: form.accentColor || colors?.[600] }}
                  >
                    {(brandForm?.companyName || 'T').slice(0, 1)}
                  </span>
                )
              ) : null}
              <div>
                <p className="font-semibold">{form.title || 'Fee Receipt'}</p>
                <p className="text-xs text-slate-500">{brandForm?.companyName || 'Your centre'}</p>
              </div>
            </div>
            {form.showGstin && brandForm?.gstin ? (
              <p className="mt-2 text-xs text-slate-500">GSTIN {brandForm.gstin}</p>
            ) : null}
            {form.showAddress ? (
              <p className="mt-1 text-xs text-slate-500">
                {[brandForm?.addressLine1, brandForm?.city, brandForm?.region].filter(Boolean).join(', ') ||
                  'Address on file'}
              </p>
            ) : null}
            <div className="mt-4 text-sm">
              <p>Student: Demo Student</p>
              <p>Amount: ₹2,500</p>
              <p>Period: March 2026</p>
            </div>
            {form.showFooter ? (
              <p className={`mt-4 text-xs ${muted}`}>{brandForm?.receiptFooter || 'Thank you.'}</p>
            ) : null}
            <p className={`mt-2 text-[10px] ${muted}`}>{form.paperSize} · live layout</p>
          </div>
        </CardShell>
      </div>
    </Panel>
  );
}

export function ChannelTemplatesPanel({
  night,
  templates,
  setTemplates,
  templateQ,
  setTemplateQ,
  channelFilter,
  setChannelFilter,
  editing,
  setEditing,
  saving,
  setSaving,
  setError,
  setMessage,
}) {
  const text = night ? 'text-slate-100' : 'text-slate-900';
  const muted = night ? 'text-slate-400' : 'text-slate-500';

  return (
    <Panel
      title="WhatsApp & SMS templates"
      subtitle="Short copy for fee, absent, and OTP messages. Use {{variables}}."
      night={night}
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {['', 'whatsapp', 'sms'].map((c) => (
          <button
            key={c || 'all'}
            type="button"
            onClick={() => setChannelFilter(c)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              channelFilter === c
                ? 'bg-brand-600 text-white'
                : night
                  ? 'bg-white/10 text-slate-300'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {c ? c.toUpperCase() : 'All'}
          </button>
        ))}
        <input
          value={templateQ}
          onChange={(e) => setTemplateQ(e.target.value)}
          placeholder="Search…"
          className={`${inputClass(night)} max-w-xs`}
        />
      </div>
      <CardShell night={night} className="overflow-hidden p-0 sm:p-0">
        {templates.map((t) => (
          <div
            key={t.code}
            className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 last:border-0 ${
              night ? 'border-white/5' : 'border-slate-50'
            }`}
          >
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${text}`}>{t.name}</p>
              <p className={`text-xs ${muted}`}>
                {t.channel} · {t.code}
              </p>
            </div>
            <button
              type="button"
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${night ? 'border-white/15' : 'border-slate-200'}`}
              onClick={() => setEditing(t)}
            >
              Edit
            </button>
          </div>
        ))}
        {!templates.length ? <p className={`px-4 py-8 text-sm ${muted}`}>No templates.</p> : null}
      </CardShell>

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">{editing.name}</h3>
            <p className="mt-1 text-xs text-slate-500">
              Variables: {(editing.variables || []).map((v) => `{{${v}}}`).join(' · ')}
            </p>
            <textarea
              rows={6}
              className={`${inputClass(false)} mt-3`}
              value={editing.body || ''}
              onChange={(e) => setEditing({ ...editing, body: e.target.value })}
            />
            <select
              className={`${inputClass(false)} mt-2`}
              value={editing.status || 'active'}
              onChange={(e) => setEditing({ ...editing, status: e.target.value })}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                className="btn btn-primary"
                onClick={async () => {
                  setSaving(true);
                  try {
                    const res = await api.put(`/system-settings/channel-templates/${editing.code}`, {
                      body: editing.body,
                      status: editing.status,
                    });
                    setTemplates((prev) =>
                      prev.map((t) =>
                        t.code === res.data.template.code ? { ...t, ...res.data.template } : t
                      )
                    );
                    setEditing(null);
                    setMessage('Template saved');
                  } catch (err) {
                    setError(err.response?.data?.message || err.message || 'Save failed');
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

export function ReminderRulesPanel({
  overview,
  form,
  setForm,
  markDirty,
  dirty,
  saving,
  savedFlash,
  hydrate,
  savePatch,
  night,
}) {
  if (!form) return null;
  return (
    <Panel
      title="Auto fee-reminder rules"
      subtitle="When overdue fees trigger follow-ups (day 1 / 3 / 7…)."
      night={night}
      actions={
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={savedFlash}
          onReset={() => hydrate(overview)}
          onSave={() => savePatch({ settings: { reminderRules: form } })}
        />
      }
    >
      <div className="space-y-3">
        <ToggleRow
          label="Enable auto reminders"
          checked={Boolean(form.enabled)}
          night={night}
          onChange={(v) => markDirty(() => setForm({ ...form, enabled: v }))}
        />
        <CardShell night={night}>
          <p className="mb-2 text-xs font-medium text-slate-500">Remind after overdue days</p>
          <div className="flex flex-wrap gap-2">
            {[1, 3, 5, 7, 14].map((d) => {
              const on = (form.days || []).includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    markDirty(() => {
                      const set = new Set(form.days || []);
                      if (set.has(d)) set.delete(d);
                      else set.add(d);
                      setForm({ ...form, days: [...set].sort((a, b) => a - b) });
                    })
                  }
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    on
                      ? 'bg-brand-600 text-white'
                      : night
                        ? 'bg-white/10 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Day {d}
                </button>
              );
            })}
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {['email', 'whatsapp', 'sms'].map((c) => (
              <ToggleRow
                key={c}
                label={c.toUpperCase()}
                checked={Boolean(form.channels?.[c])}
                night={night}
                onChange={(v) =>
                  markDirty(() => setForm({ ...form, channels: { ...form.channels, [c]: v } }))
                }
              />
            ))}
          </div>
          <Field label="Cooldownoldown (hours)" className="mt-3 max-w-xs">
            <input
              type="number"
              min={1}
              max={168}
              className={inputClass(night)}
              value={form.cooldownHours || 24}
              onChange={(e) => markDirty(() => setForm({ ...form, cooldownHours: Number(e.target.value) }))}
            />
          </Field>
        </CardShell>
      </div>
    </Panel>
  );
}

export function BackupPanel({
  overview,
  form,
  setForm,
  markDirty,
  dirty,
  saving,
  savedFlash,
  hydrate,
  savePatch,
  night,
  setMessage,
  setError,
}) {
  const muted = night ? 'text-slate-400' : 'text-slate-500';
  const [running, setRunning] = useState(false);
  if (!form) return null;

  return (
    <Panel
      title="Backup & restore"
      subtitle="Schedule centre data snapshots. Full CSV export still lives in Reports / Privacy."
      night={night}
      actions={
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={savedFlash}
          onReset={() => hydrate(overview)}
          onSave={() => savePatch({ settings: { backup: form } })}
        />
      }
    >
      <div className="space-y-3">
        <ToggleRow
          label="Enable scheduled backup"
          checked={Boolean(form.enabled)}
          night={night}
          onChange={(v) => markDirty(() => setForm({ ...form, enabled: v }))}
        />
        <CardShell night={night}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Schedule">
              <select
                className={inputClass(night)}
                value={form.schedule}
                onChange={(e) => markDirty(() => setForm({ ...form, schedule: e.target.value }))}
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </Field>
            <Field label="Weekday (weekly)">
              <select
                className={inputClass(night)}
                value={form.dayOfWeek}
                onChange={(e) => markDirty(() => setForm({ ...form, dayOfWeek: Number(e.target.value) }))}
              >
                {DAY_LABELS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              ['includeStudents', 'Students'],
              ['includePayments', 'Payments'],
              ['includeAttendance', 'Attendance'],
              ['includeModules', 'Modules'],
            ].map(([k, label]) => (
              <ToggleRow
                key={k}
                label={label}
                checked={Boolean(form[k])}
                night={night}
                onChange={(v) => markDirty(() => setForm({ ...form, [k]: v }))}
              />
            ))}
          </div>
          <p className={`mt-3 text-xs ${muted}`}>
            Last run: {form.lastRunAt ? new Date(form.lastRunAt).toLocaleString() : 'Never'}
          </p>
          <button
            type="button"
            disabled={running}
            className="btn btn-primary mt-3"
            onClick={async () => {
              setRunning(true);
              try {
                const res = await api.post('/system-settings/backup/run');
                setForm({ ...form, ...(res.data.backup || {}) });
                setMessage(res.data.message || 'Backup recorded');
              } catch (err) {
                setError(err.response?.data?.message || err.message || 'Backup failed');
              } finally {
                setRunning(false);
              }
            }}
          >
            {running ? 'Running…' : 'Run backup now'}
          </button>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <Link to="/app/reports" className="text-brand-600 hover:underline">
              Open reports →
            </Link>
            <Link to="/account?section=privacy" className="text-brand-600 hover:underline">
              Privacy export →
            </Link>
          </div>
        </CardShell>
      </div>
    </Panel>
  );
}

export function CustomDomainPanel({
  overview,
  form,
  setForm,
  markDirty,
  dirty,
  saving,
  savedFlash,
  hydrate,
  savePatch,
  night,
}) {
  if (!form) return null;
  if (overview?.customDomain?.managedByPlatform) {
    return (
      <Panel
        title="Custom domain"
        subtitle="UrbanCode sets up the domain on the platform. This page shows the status only."
        night={night}
      >
        <CardShell night={night}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 break-all text-sm font-semibold">{form.domain || 'No domain set'}</p>
            <StatusBadge status={form.status || 'not_configured'} />
          </div>
        </CardShell>
      </Panel>
    );
  }
  return (
    <Panel
      title="Custom domain"
      subtitle="Point a domain like fees.yourcentre.com at the parent portal."
      night={night}
      actions={
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={savedFlash}
          onReset={() => hydrate(overview)}
          onSave={() => savePatch({ settings: { customDomain: form } })}
        />
      }
    >
      <CardShell night={night}>
        <Field label="Domain" hint="Example: fees.urbancode.in">
          <input
            className={inputClass(night)}
            value={form.domain || ''}
            onChange={(e) =>
              markDirty(() =>
                setForm({
                  ...form,
                  domain: e.target.value,
                  status: e.target.value.trim() ? 'pending_dns' : 'not_configured',
                })
              )
            }
            placeholder="fees.yourcentre.com"
          />
        </Field>
        <Field label="Parent portal path" className="mt-3">
          <input
            className={inputClass(night)}
            value={form.parentPortalPath || '/parent'}
            onChange={(e) => markDirty(() => setForm({ ...form, parentPortalPath: e.target.value }))}
          />
        </Field>
        <p className="mt-3 text-xs text-slate-500">
          Status: <strong>{form.status || 'not_configured'}</strong> — add a CNAME to your Tusion host after
          saving.
        </p>
      </CardShell>
    </Panel>
  );
}

export function StoragePanel({
  overview,
  form,
  setForm,
  markDirty,
  dirty,
  saving,
  savedFlash,
  hydrate,
  savePatch,
  night,
}) {
  if (!form) return null;
  return (
    <Panel
      title="Storage / uploads"
      subtitle="Logo and material upload policy. Files can use secure URLs until object storage is connected."
      night={night}
      actions={
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={savedFlash}
          onReset={() => hydrate(overview)}
          onSave={() => savePatch({ settings: { storage: form } })}
        />
      }
    >
      <div className="space-y-3">
        <ToggleRow
          label="Allow logo upload / URL"
          checked={Boolean(form.allowLogoUpload)}
          night={night}
          onChange={(v) => markDirty(() => setForm({ ...form, allowLogoUpload: v }))}
        />
        <ToggleRow
          label="Allow study material links"
          checked={Boolean(form.allowMaterialUpload)}
          night={night}
          onChange={(v) => markDirty(() => setForm({ ...form, allowMaterialUpload: v }))}
        />
        <CardShell night={night}>
          <Field label="Max upload size (MB)">
            <input
              type="number"
              min={1}
              max={50}
              className={inputClass(night)}
              value={form.maxUploadMb || 5}
              onChange={(e) => markDirty(() => setForm({ ...form, maxUploadMb: Number(e.target.value) }))}
            />
          </Field>
          <Field label="Provider notes" className="mt-3">
            <textarea
              rows={3}
              className={inputClass(night)}
              value={form.notes || ''}
              onChange={(e) => markDirty(() => setForm({ ...form, notes: e.target.value }))}
              placeholder="e.g. Use Cloudinary / S3 bucket xyz"
            />
          </Field>
        </CardShell>
      </div>
    </Panel>
  );
}

export function AiDigestPanel({
  overview,
  form,
  setForm,
  markDirty,
  dirty,
  saving,
  savedFlash,
  hydrate,
  savePatch,
  night,
  setMessage,
  setError,
}) {
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);
  if (!form) return null;

  return (
    <Panel
      title="AI centre summary"
      subtitle="Weekly digest of at-risk students, fees, and attendance for owners."
      night={night}
      actions={
        <SaveBar
          dirty={dirty}
          saving={saving}
          saved={savedFlash}
          onReset={() => hydrate(overview)}
          onSave={() => savePatch({ settings: { aiDigest: form } })}
        />
      }
    >
      <div className="space-y-3">
        <ToggleRow
          label="Enable weekly digest"
          checked={Boolean(form.enabled)}
          night={night}
          onChange={(v) => markDirty(() => setForm({ ...form, enabled: v }))}
        />
        <CardShell night={night}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Weekday">
              <select
                className={inputClass(night)}
                value={form.weekday}
                onChange={(e) => markDirty(() => setForm({ ...form, weekday: Number(e.target.value) }))}
              >
                {DAY_LABELS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Time">
              <input
                type="time"
                className={inputClass(night)}
                value={form.time || '08:00'}
                onChange={(e) => markDirty(() => setForm({ ...form, time: e.target.value }))}
              />
            </Field>
          </div>
          <div className="mt-3 space-y-2">
            <ToggleRow
              label="Include at-risk students"
              checked={Boolean(form.includeAtRisk)}
              night={night}
              onChange={(v) => markDirty(() => setForm({ ...form, includeAtRisk: v }))}
            />
            <ToggleRow
              label="Include fee pressure"
              checked={Boolean(form.includeFees)}
              night={night}
              onChange={(v) => markDirty(() => setForm({ ...form, includeFees: v }))}
            />
            <ToggleRow
              label="Include attendance"
              checked={Boolean(form.includeAttendance)}
              night={night}
              onChange={(v) => markDirty(() => setForm({ ...form, includeAttendance: v }))}
            />
            <ToggleRow
              label="Email owners"
              checked={Boolean(form.emailOwners)}
              night={night}
              onChange={(v) => markDirty(() => setForm({ ...form, emailOwners: v }))}
            />
          </div>
          <button
            type="button"
            disabled={loading}
            className="btn btn-primary mt-4"
            onClick={async () => {
              setLoading(true);
              try {
                const res = await api.post('/system-settings/ai-digest/preview');
                setPreview(res.data.digest || '');
                setMessage('Digest preview ready');
              } catch (err) {
                setError(err.response?.data?.message || err.message || 'Preview failed');
              } finally {
                setLoading(false);
              }
            }}
          >
            {loading ? 'Generating…' : 'Preview digest now'}
          </button>
          {preview ? (
            <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              {preview}
            </pre>
          ) : null}
        </CardShell>
      </div>
    </Panel>
  );
}

export function DangerZonePanel({ night, tenantName, setMessage, setError }) {
  const [email, setEmail] = useState('');
  const [confirmName, setConfirmName] = useState('');
  const [busy, setBusy] = useState(false);
  const muted = night ? 'text-slate-400' : 'text-slate-500';

  return (
    <Panel
      title="Danger zone"
      subtitle="Transfer ownership or request workspace deletion. These actions are audited."
      night={night}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <CardShell night={night}>
          <p className="text-sm font-semibold text-slate-900">Transfer ownership</p>
          <p className={`mt-1 text-xs ${muted}`}>Target must already be an active member.</p>
          <input
            className={`${inputClass(night)} mt-3`}
            placeholder="new-owner@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button
            type="button"
            disabled={busy || !email}
            className="btn btn-primary mt-3"
            onClick={async () => {
              setBusy(true);
              try {
                const res = await api.post('/system-settings/transfer-ownership', { email });
                setMessage(res.data.message || 'Transferred');
                setEmail('');
              } catch (err) {
                setError(err.response?.data?.message || err.message || 'Transfer failed');
              } finally {
                setBusy(false);
              }
            }}
          >
            Transfer
          </button>
        </CardShell>
        <CardShell night={night}>
          <p className="text-sm font-semibold text-red-700">Delete workspace</p>
          <p className={`mt-1 text-xs ${muted}`}>
            Type <strong>{tenantName}</strong> to confirm.
          </p>
          <input
            className={`${inputClass(night)} mt-3`}
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder={tenantName}
          />
          <button
            type="button"
            disabled={busy || confirmName !== tenantName}
            className="btn btn-danger mt-3"
            onClick={async () => {
              setBusy(true);
              try {
                const res = await api.post('/system-settings/delete-workspace', { confirmName });
                setMessage(res.data.message || 'Delete requested');
              } catch (err) {
                setError(err.response?.data?.message || err.message || 'Delete failed');
              } finally {
                setBusy(false);
              }
            }}
          >
            Request deletion
          </button>
        </CardShell>
      </div>
    </Panel>
  );
}

export { ToggleRow, CardShell, Panel, Field, inputClass, SaveBar };
