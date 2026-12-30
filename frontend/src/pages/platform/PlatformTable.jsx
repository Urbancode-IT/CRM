import { useMemo, useState } from 'react';

export default function PlatformTable({ title, rows, columns, searchKeys = [], empty = 'No records yet.' }) {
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

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-xl font-semibold">{title}</h1>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search"
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
      </div>
      {!filtered.length ? <p className="mt-4 text-sm text-slate-500">{empty}</p> : null}
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="px-4 py-2">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.id || JSON.stringify(row)} className="border-t border-slate-100">
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-2 align-top">
                    {col.render ? col.render(row) : String(valueAt(row, col.key) ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function valueAt(row, path) {
  return String(path)
    .split('.')
    .reduce((acc, key) => (acc == null ? acc : acc[key]), row);
}
