import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatMoney } from '../utils/format';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import PhoneInput from '../components/PhoneInput';
import { TableSkeleton } from '../components/Skeleton';
import { IconButton, PencilIcon, TrashIcon } from '../components/icons';
import { toastError, toastSuccess } from '../utils/toast';
import { isValidNationalNumber, parseStoredPhone } from '../utils/phone';

const FIELD_TYPES = ['text', 'number', 'email', 'phone', 'date', 'dropdown', 'textarea'];
const PAGE_SIZE = 25;

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  parentName: '',
  parentEmail: '',
  parentPhone: '',
  subjects: '',
  grade: '',
  batch: '',
  monthlyFee: '',
  status: 'active',
  customValues: {},
};

const emptyFieldForm = { name: '', type: 'text', options: '', required: false };

const IMPORT_KEYS = [
  'name',
  'email',
  'phone',
  'parentName',
  'parentEmail',
  'parentPhone',
  'subjects',
  'grade',
  'batch',
  'monthlyFee',
  'status',
  'notes',
];

function mapCustomValues(raw) {
  if (!raw) return {};
  if (raw instanceof Map) return Object.fromEntries(raw);
  return { ...raw };
}

function parseCsv(text) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const row = {};
    headers.forEach((header, i) => {
      const key = normalizeHeader(header);
      if (!key) return;
      row[key] = (cells[i] || '').trim();
    });
    if (row.subjects && typeof row.subjects === 'string') {
      row.subjects = row.subjects.split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (row.monthlyFee != null && row.monthlyFee !== '') row.monthlyFee = Number(row.monthlyFee) || 0;
    return row;
  });
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function normalizeHeader(header) {
  const h = String(header || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '');
  const map = {
    name: 'name',
    studentname: 'name',
    email: 'email',
    phone: 'phone',
    mobile: 'phone',
    parentname: 'parentName',
    parentemail: 'parentEmail',
    parentphone: 'parentPhone',
    subjects: 'subjects',
    subject: 'subjects',
    grade: 'grade',
    level: 'grade',
    batch: 'batch',
    monthlyfee: 'monthlyFee',
    fee: 'monthlyFee',
    status: 'status',
    notes: 'notes',
  };
  return map[h] || (IMPORT_KEYS.includes(header) ? header : null);
}

export default function Students() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [branches, setBranches] = useState([]);
  const [branchFilter, setBranchFilter] = useState(() => {
    try {
      return localStorage.getItem('tusion_active_branch') || '';
    } catch {
      return '';
    }
  });
  const [sort, setSort] = useState('name');
  const [order, setOrder] = useState('asc');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importPreview, setImportPreview] = useState([]);
  const [importResult, setImportResult] = useState(null);

  const [studentsModuleId, setStudentsModuleId] = useState(null);
  const [extraFields, setExtraFields] = useState([]);
  const [showAddField, setShowAddField] = useState(false);
  const [fieldForm, setFieldForm] = useState(emptyFieldForm);
  const [fieldBusy, setFieldBusy] = useState(false);

  const phoneCountry = user?.country || user?.tenant?.branding?.country || 'India';
  const canManageFields = user?.role === 'owner' || user?.role === 'admin';
  const pageLabel = useMemo(() => `Page ${page} of ${pages} · ${total} students`, [page, pages, total]);

  function load() {
    setLoadError('');
    setLoading(true);
    api
      .get('/students', {
        params: {
          search: search || undefined,
          status: statusFilter || undefined,
          branchId: branchFilter || undefined,
          page,
          limit: PAGE_SIZE,
          sort,
          order,
        },
      })
      .then((res) => {
        const data = res.data;
        if (Array.isArray(data)) {
          setStudents(data);
          setTotal(data.length);
          setPages(1);
        } else {
          setStudents(data.items || []);
          setTotal(data.total || 0);
          setPages(data.pages || 1);
        }
      })
      .catch((err) => setLoadError(err.response?.data?.message || 'Failed to load students'))
      .finally(() => setLoading(false));
  }

  async function loadExtraFields() {
    try {
      const res = await api.get('/custom-modules');
      const studentsMod = (res.data.modules || []).find((m) => m.systemKey === 'students');
      if (!studentsMod) {
        setStudentsModuleId(null);
        setExtraFields([]);
        return;
      }
      setStudentsModuleId(studentsMod._id);
      const fieldsRes = await api.get(`/custom-modules/${studentsMod._id}/fields`);
      setExtraFields(fieldsRes.data.fields || []);
    } catch {
      // Extra fields are optional
    }
  }

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, branchFilter, page, sort, order]);

  useEffect(() => {
    loadExtraFields();
    api
      .get('/centre-desk/branches')
      .then((res) => setBranches((res.data.branches || []).filter((b) => b.status !== 'inactive')))
      .catch(() => setBranches([]));
  }, []);

  function toggleSort(key) {
    if (sort === key) setOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setSort(key);
      setOrder('asc');
    }
    setPage(1);
  }

  function openCreate() {
    setEditingId(null);
    setForm({ ...emptyForm, customValues: {} });
    setShowForm(true);
    setShowAddField(false);
    setFieldForm(emptyFieldForm);
    setError('');
  }

  function openEdit(student) {
    setEditingId(student._id);
    setForm({
      name: student.name || '',
      email: student.email || '',
      phone: student.phone || '',
      parentName: student.parentName || '',
      parentEmail: student.parentEmail || '',
      parentPhone: student.parentPhone || '',
      subjects: (student.subjects || []).join(', '),
      grade: student.grade || '',
      batch: student.batch || '',
      monthlyFee: String(student.monthlyFee ?? ''),
      status: student.status || 'active',
      customValues: mapCustomValues(student.customValues),
    });
    setShowForm(true);
    setShowAddField(false);
    setFieldForm(emptyFieldForm);
    setError('');
  }

  function setCustomValue(key, value) {
    setForm((prev) => ({
      ...prev,
      customValues: { ...prev.customValues, [key]: value },
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    for (const [label, raw] of [
      ['Phone', form.phone],
      ['Parent phone', form.parentPhone],
    ]) {
      if (!raw) continue;
      const parsed = parseStoredPhone(raw, phoneCountry);
      if (!isValidNationalNumber(parsed.national, parsed.countryId)) {
        setError(`${label}: enter a valid number for ${parsed.countryId === 'OTHER' ? 'the selected country' : parsed.countryId}`);
        return;
      }
    }
    const payload = {
      ...form,
      subjects: form.subjects ? form.subjects.split(',').map((s) => s.trim()).filter(Boolean) : [],
      monthlyFee: Number(form.monthlyFee) || 0,
      customValues: form.customValues || {},
    };
    try {
      if (editingId) await api.put(`/students/${editingId}`, payload);
      else await api.post('/students', payload);
      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
      setShowAddField(false);
      toastSuccess(editingId ? 'Student updated' : 'Student added');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save student');
    }
  }

  async function handleAddField(e) {
    e.preventDefault();
    if (!studentsModuleId || !fieldForm.name.trim()) return;
    setFieldBusy(true);
    setError('');
    try {
      await api.post(`/custom-modules/${studentsModuleId}/fields`, {
        name: fieldForm.name.trim(),
        type: fieldForm.type,
        required: fieldForm.required,
        options:
          fieldForm.type === 'dropdown'
            ? fieldForm.options.split(',').map((s) => s.trim()).filter(Boolean)
            : [],
      });
      setFieldForm(emptyFieldForm);
      setShowAddField(false);
      await loadExtraFields();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add field');
    } finally {
      setFieldBusy(false);
    }
  }

  async function handleDeleteField(fieldId) {
    if (!studentsModuleId || !canManageFields) return;
    setFieldBusy(true);
    setError('');
    try {
      await api.delete(`/custom-modules/${studentsModuleId}/fields/${fieldId}`);
      await loadExtraFields();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete field');
    } finally {
      setFieldBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteId) return;
    setDeleting(true);
    try {
      await api.delete(`/students/${deleteId}`);
      if (editingId === deleteId) {
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm);
        setShowAddField(false);
      }
      setDeleteId(null);
      toastSuccess('Moved to recycle bin');
      load();
    } catch (err) {
      const msg = err.response?.data?.message || 'Delete failed';
      setError(msg);
      toastError(msg);
    } finally {
      setDeleting(false);
    }
  }

  async function onImportFile(file) {
    if (!file) return;
    setImportResult(null);
    const text = await file.text();
    const rows = parseCsv(text).filter((r) => r.name);
    setImportPreview(rows.slice(0, 5));
    setImportBusy(true);
    try {
      const dry = await api.post('/students/import', { rows, dryRun: true });
      setImportResult({ dryRun: true, ...dry.data, rows });
    } catch (err) {
      toastError(err.response?.data?.message || 'Could not parse import');
    } finally {
      setImportBusy(false);
    }
  }

  async function confirmImport() {
    if (!importResult?.rows?.length) return;
    setImportBusy(true);
    try {
      const res = await api.post('/students/import', { rows: importResult.rows, dryRun: false });
      setImportResult({ dryRun: false, ...res.data });
      toastSuccess(`Imported ${res.data.created} student(s)`);
      load();
    } catch (err) {
      toastError(err.response?.data?.message || 'Import failed');
    } finally {
      setImportBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Students</h1>
          <p className="text-sm text-slate-500">{pageLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setImportOpen(true);
              setImportPreview([]);
              setImportResult(null);
            }}
            className="rounded-md border border-brand-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-brand-50"
          >
            Import CSV
          </button>
          <button
            onClick={() => (showForm ? (setShowForm(false), setEditingId(null), setShowAddField(false)) : openCreate())}
            className="rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            {showForm ? 'Cancel' : 'Add student'}
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-2 gap-3 rounded-xl border border-brand-100 bg-white p-4 shadow-sm md:grid-cols-3"
        >
          {error && (
            <div className="col-span-full rounded-md bg-[#fdeaea] px-3 py-2 text-sm text-[#d03b3b]">
              {error}
            </div>
          )}
          <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
          <Field label="Student email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
          <PhoneInput
            label="Phone"
            value={form.phone}
            defaultCountry={phoneCountry}
            onChange={(v) => setForm({ ...form, phone: v })}
          />
          <Field label="Parent name" value={form.parentName} onChange={(v) => setForm({ ...form, parentName: v })} />
          <Field label="Parent email" value={form.parentEmail} onChange={(v) => setForm({ ...form, parentEmail: v })} />
          <PhoneInput
            label="Parent phone"
            value={form.parentPhone}
            defaultCountry={phoneCountry}
            onChange={(v) => setForm({ ...form, parentPhone: v })}
          />
          <Field label="Subjects (comma separated)" value={form.subjects} onChange={(v) => setForm({ ...form, subjects: v })} />
          <Field label="Grade / level" value={form.grade} onChange={(v) => setForm({ ...form, grade: v })} />
          <Field label="Batch" value={form.batch} onChange={(v) => setForm({ ...form, batch: v })} />
          <Field
            label="Date of birth"
            type="date"
            value={form.customValues?.dateOfBirth || ''}
            onChange={(v) => setCustomValue('dateOfBirth', v)}
          />
          <Field label="Monthly fee" type="number" value={form.monthlyFee} onChange={(v) => setForm({ ...form, monthlyFee: v })} required />
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Branch</label>
            <select
              value={form.customValues?.branchId || ''}
              onChange={(e) => setCustomValue('branchId', e.target.value)}
              className="w-full rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="">No branch</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            >
              <option value="active">active</option>
              <option value="inactive">inactive</option>
            </select>
          </div>

          {extraFields.map((f) => (
            <CustomFieldInput
              key={f._id}
              field={f}
              value={form.customValues?.[f.key] ?? ''}
              onChange={(v) => setCustomValue(f.key, v)}
              onDelete={canManageFields ? () => handleDeleteField(f._id) : undefined}
              busy={fieldBusy}
            />
          ))}

          {canManageFields && (
            <div className="col-span-full space-y-2 border-t border-brand-50 pt-3">
              {!showAddField ? (
                <button
                  type="button"
                  onClick={() => setShowAddField(true)}
                  className="rounded-md border border-brand-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-brand-50"
                >
                  + Add field
                </button>
              ) : (
                <div className="grid gap-2 rounded-lg border border-dashed border-brand-200 bg-brand-50/40 p-3 md:grid-cols-4">
                  <input
                    required
                    placeholder="Field name"
                    value={fieldForm.name}
                    onChange={(e) => setFieldForm({ ...fieldForm, name: e.target.value })}
                    className="rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  />
                  <select
                    value={fieldForm.type}
                    onChange={(e) => setFieldForm({ ...fieldForm, type: e.target.value })}
                    className="rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {fieldForm.type === 'dropdown' ? (
                    <input
                      placeholder="Options (comma separated)"
                      value={fieldForm.options}
                      onChange={(e) => setFieldForm({ ...fieldForm, options: e.target.value })}
                      className="rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                    />
                  ) : (
                    <label className="flex items-center gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={fieldForm.required}
                        onChange={(e) => setFieldForm({ ...fieldForm, required: e.target.checked })}
                      />
                      Required
                    </label>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={fieldBusy}
                      onClick={handleAddField}
                      className="rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                    >
                      {fieldBusy ? 'Saving...' : 'Save field'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddField(false);
                        setFieldForm(emptyFieldForm);
                      }}
                      className="rounded-md border border-brand-200 px-3 py-2 text-sm text-slate-600 hover:bg-white"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="col-span-full flex flex-wrap items-center gap-2">
            <button type="submit" className="rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700">
              {editingId ? 'Update student' : 'Save student'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => setDeleteId(editingId)}
                className="rounded-md border border-[#f0c4c4] bg-[#fdeaea] px-3 py-2 text-sm font-medium text-[#d03b3b] hover:bg-[#f9d6d6]"
              >
                Delete student
              </button>
            )}
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-label="Search students"
          placeholder="Search by name, phone, parent..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="w-full max-w-sm rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
        />
        <select
          aria-label="Status filter"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-brand-200 px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        {branches.length > 0 ? (
          <select
            aria-label="Branch filter"
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              try {
                if (e.target.value) localStorage.setItem('tusion_active_branch', e.target.value);
                else localStorage.removeItem('tusion_active_branch');
              } catch {
                /* ignore */
              }
              setPage(1);
            }}
            className="rounded-md border border-brand-200 px-3 py-2 text-sm"
          >
            <option value="">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value="unassigned">Unassigned</option>
          </select>
        ) : null}
      </div>

      {loadError && <div className="text-sm text-[#d03b3b]">{loadError}</div>}
      {loading ? <TableSkeleton rows={6} cols={7} /> : null}

      {!loading && students.length === 0 ? (
        <EmptyState
          title={search || statusFilter ? 'No matching students' : 'No students yet'}
          description={
            search || statusFilter
              ? 'Try clearing filters or searching a different name.'
              : 'Add your first student or import a CSV from your old spreadsheet.'
          }
          actionLabel={search || statusFilter ? undefined : 'Add student'}
          onAction={search || statusFilter ? undefined : openCreate}
        >
          {!search && !statusFilter ? (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="mt-2 text-sm font-medium text-brand-700 underline"
            >
              Import CSV instead
            </button>
          ) : null}
        </EmptyState>
      ) : null}

      {!loading && students.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-brand-100 bg-white shadow-sm shadow-brand-900/5">
            <table className="w-full text-sm">
              <thead className="bg-brand-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {[
                    ['name', 'Name'],
                    ['grade', 'Grade'],
                    ['batch', 'Batch'],
                    [null, 'Subjects'],
                    ['monthlyFee', 'Monthly fee'],
                    ['status', 'Status'],
                    [null, 'Actions'],
                  ].map(([key, label]) => (
                    <th key={label} className="px-4 py-2">
                      {key ? (
                        <button type="button" onClick={() => toggleSort(key)} className="hover:text-slate-800">
                          {label}
                          {sort === key ? (order === 'asc' ? ' ↑' : ' ↓') : ''}
                        </button>
                      ) : (
                        label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s._id} className="border-t border-brand-50 hover:bg-brand-50/70">
                    <td className="px-4 py-2">
                      <Link to={`/app/students/${s._id}`} className="font-medium text-slate-900 hover:underline">
                        {s.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2">{s.grade || '-'}</td>
                    <td className="px-4 py-2">{s.batch || '-'}</td>
                    <td className="px-4 py-2">{(s.subjects || []).join(', ') || '-'}</td>
                    <td className="px-4 py-2">{formatMoney(s.monthlyFee, user?.currencyLocale)}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          s.status === 'active' ? 'bg-[#eaf7ea] text-[#0ca30c]' : 'bg-brand-100 text-slate-500'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-1">
                        <IconButton label="Edit" onClick={() => openEdit(s)}>
                          <PencilIcon />
                        </IconButton>
                        <IconButton label="Delete" tone="danger" onClick={() => setDeleteId(s._id)}>
                          <TrashIcon />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-sm disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-slate-500">{pageLabel}</span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Move to recycle bin"
        message="This student will move to Recycle Bin. You can restore later, or delete forever from there."
        confirmLabel="Move to bin"
        busy={deleting}
        onClose={() => {
          if (!deleting) setDeleteId(null);
        }}
        onConfirm={confirmDelete}
      />

      <Modal
        open={importOpen}
        title="Import students from CSV"
        size="md"
        onClose={() => (!importBusy ? setImportOpen(false) : null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              disabled={importBusy}
              className="rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              Close
            </button>
            {importResult?.dryRun && importResult.valid > 0 ? (
              <button
                type="button"
                disabled={importBusy}
                onClick={confirmImport}
                className="rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {importBusy ? 'Importing…' : `Import ${importResult.valid} rows`}
              </button>
            ) : null}
          </>
        }
      >
        <p className="text-sm text-slate-500">
          Headers supported: name, email, phone, parentName, parentEmail, parentPhone, subjects, grade,
          batch, monthlyFee, status, notes.
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          className="mt-3 block w-full text-sm"
          onChange={(e) => onImportFile(e.target.files?.[0])}
        />
        {importResult ? (
          <p className="mt-3 text-sm text-slate-700">
            {importResult.dryRun
              ? `Ready: ${importResult.valid} valid, ${importResult.invalid} invalid`
              : `Done: ${importResult.created} created, ${importResult.failed} failed`}
          </p>
        ) : null}
        {importPreview.length ? (
          <ul className="mt-3 max-h-40 overflow-auto rounded-md border border-slate-100 text-xs text-slate-600">
            {importPreview.map((r, i) => (
              <li key={`${r.name}-${i}`} className="border-b border-slate-50 px-2 py-1">
                {r.name} · {r.batch || 'no batch'} · {r.monthlyFee ?? '-'}
              </li>
            ))}
          </ul>
        ) : null}
      </Modal>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', required = false, maxLength, inputMode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        maxLength={maxLength}
        inputMode={inputMode}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
      />
    </div>
  );
}

function CustomFieldInput({ field, value, onChange, onDelete, busy }) {
  const inputClass =
    'w-full rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none';

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-slate-600">
          {field.name}
          {field.required ? ' *' : ''}
        </label>
        {onDelete ? (
          <IconButton label="Remove field" tone="danger" disabled={busy} onClick={onDelete} className="h-6 w-6">
            <TrashIcon className="h-3.5 w-3.5" />
          </IconButton>
        ) : null}
      </div>
      {field.type === 'textarea' ? (
        <textarea
          required={field.required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          className={inputClass}
        />
      ) : field.type === 'dropdown' ? (
        <select
          required={field.required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        >
          <option value="">Select</option>
          {(field.options || []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.type === 'email' ? 'email' : 'text'}
          required={field.required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || ''}
          className={inputClass}
        />
      )}
    </div>
  );
}
