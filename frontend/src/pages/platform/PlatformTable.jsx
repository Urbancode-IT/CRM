import { useMemo, useState } from 'react';
import StatusBadge from '../../components/StatusBadge';
import PageHeader from '../../components/PageHeader';

export default function PlatformTable({
  title,
  rows,
  columns,
  searchKeys = [],
  empty = 'No records yet.',
  actions = null,
  subtitle,
  embedded = false,
}) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      (searchKeys.length ? searchKeys : columns.map((col) => col.key)).some((key) =>
        String(valueAt(row, key) ?? '')
          .toLowerCase()
          .includes(needle)
      )
    );
  }, [q, rows, columns, searchKeys]);

  const search = (
    <input
      value={q}
      onChange={(e) => setQ(e.target.value)}
      placeholder="Search"
      aria-label={`Search ${title}`}
      className="input w-full sm:w-64"
    />
  );

  return (
    <div>
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">{title}</h2>
          {search}
        </div>
      ) : (
        <PageHeader title={title} subtitle={subtitle}>
          {search}
          {actions}
        </PageHeader>
      )}
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="table-head">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="px-4 py-2.5">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.id || JSON.stringify(row)} className="border-t border-slate-100">
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 align-middle">
                    {col.render ? col.render(row) : formatCell(row, col.key)}
                  </td>
                ))}
              </tr>
            ))}
            {!filtered.length ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-sm text-slate-500">
                  {q.trim() ? `Nothing matches "${q.trim()}".` : empty}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T/;

function formatCell(row, key) {
  const value = valueAt(row, key);
  if (value == null || value === '') return '—';
  if (key === 'status') return <StatusBadge status={value} />;
  if (typeof value === 'string' && ISO_DATE.test(value)) return new Date(value).toLocaleString();
  return String(value);
}

function valueAt(row, path) {
  return String(path)
    .split('.')
    .reduce((acc, key) => (acc == null ? acc : acc[key]), row);
}
