import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { ICON_BY_PATH, NAV_FOLDERS, isPathEnabled } from '../constants/navigation';
import Avatar from './Avatar';
import Modal from './Modal';
import { NavIcon } from './icons';

const PAGES = NAV_FOLDERS.flatMap((folder) =>
  folder.items.map((item) => ({ ...item, group: folder.name, icon: ICON_BY_PATH[item.path] || 'page' }))
);

/** Jump to any page, or open a student, from anywhere. Opens with Ctrl/Cmd + K. */
export default function QuickSearch({ open, onClose, enabledModules }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState([]);
  const [index, setIndex] = useState(0);
  const listRef = useRef(null);
  const needle = query.trim().toLowerCase();

  useEffect(() => {
    if (open) return;
    setQuery('');
    setStudents([]);
  }, [open]);

  useEffect(() => {
    if (needle.length < 2 || !isPathEnabled('/app/students', enabledModules)) {
      setStudents([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .get('/students', { params: { search: needle, limit: 6 } })
        .then((res) => {
          if (cancelled) return;
          const list = Array.isArray(res.data) ? res.data : res.data.items || [];
          setStudents(list.slice(0, 6));
        })
        .catch(() => {
          if (!cancelled) setStudents([]);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [needle, enabledModules]);

  const results = useMemo(() => {
    const pages = PAGES.filter(
      (p) => isPathEnabled(p.path, enabledModules) && (!needle || p.name.toLowerCase().includes(needle))
    ).slice(0, needle ? 8 : 10);
    return [
      ...students.map((s) => ({
        key: `s-${s._id}`,
        to: `/app/students/${s._id}`,
        name: s.name,
        group: [s.grade, s.batch].filter(Boolean).join(' · ') || 'Student',
        person: true,
      })),
      ...pages.map((p) => ({ key: p.path, to: p.path, name: p.name, group: p.group, icon: p.icon })),
    ];
  }, [needle, students, enabledModules]);

  useEffect(() => setIndex(0), [needle, students]);
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  function go(item) {
    if (!item) return;
    onClose();
    navigate(item.to);
  }

  return (
    <Modal open={open} title="Quick search" size="md" onClose={onClose}>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setIndex((i) => Math.min(i + 1, results.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setIndex((i) => Math.max(i - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            go(results[index]);
          }
        }}
        placeholder="Type a page or student name"
        aria-label="Search pages and students"
        className="input w-full"
      />
      <ul ref={listRef} role="listbox" aria-label="Results" className="mt-3 max-h-[50vh] overflow-y-auto">
        {results.map((item, i) => (
          <li key={item.key} role="option" aria-selected={i === index}>
            <button
              type="button"
              tabIndex={-1}
              onMouseEnter={() => setIndex(i)}
              onClick={() => go(item)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${
                i === index ? 'bg-slate-100' : ''
              }`}
            >
              {item.person ? (
                <Avatar name={item.name} className="h-8 w-8 text-[11px]" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center text-slate-500">
                  <NavIcon name={item.icon} />
                </span>
              )}
              <span className="min-w-0 flex-1 truncate font-semibold text-slate-900">{item.name}</span>
              <span className="shrink-0 text-xs text-slate-500">{item.group}</span>
            </button>
          </li>
        ))}
        {!results.length ? (
          <li className="px-3 py-8 text-center text-sm text-slate-500">Nothing matches “{query.trim()}”.</li>
        ) : null}
      </ul>
    </Modal>
  );
}
