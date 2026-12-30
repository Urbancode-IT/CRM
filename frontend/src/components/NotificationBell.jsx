import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { NavIcon } from './icons';

export default function NotificationBell({ night = false }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);

  function load() {
    api
      .get('/centre-desk/notifications')
      .then((res) => {
        setItems(res.data.items || []);
        setCount(res.data.count || 0);
      })
      .catch(() => {
        setItems([]);
        setCount(0);
      });
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
        className="icon-btn relative"
        title="Notifications"
        aria-label={count > 0 ? `Notifications, ${count} new` : 'Notifications'}
      >
        <NavIcon name="bell" />
        {count > 0 ? (
          <span className="absolute right-0.5 top-0.5 rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white">
            {count > 9 ? '9+' : count}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          className={`fixed inset-x-4 top-16 z-40 mt-1 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 overflow-hidden rounded-2xl border shadow-xl ${
            night ? 'border-white/10 bg-slate-950' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className={`text-sm font-bold ${night ? 'text-slate-100' : 'text-slate-800'}`}>
              Notifications
            </p>
            <button
              type="button"
              className="link-action"
              onClick={async () => {
                await api.post('/centre-desk/notifications/read', {});
                load();
              }}
            >
              Mark notes read
            </button>
          </div>
          <ul className="max-h-72 overflow-y-auto">
            {items.length === 0 ? (
              <li className="px-3 py-4 text-sm text-slate-500">All clear.</li>
            ) : (
              items.map((n) => (
                <li key={n.id} className="border-b border-slate-50 px-4 py-3 text-sm last:border-0">
                  <Link
                    to={n.href || '/app'}
                    onClick={() => setOpen(false)}
                    className={`block font-medium hover:underline ${night ? 'text-slate-100' : 'text-slate-900'}`}
                  >
                    {n.title}
                  </Link>
                  <p className="mt-0.5 text-xs capitalize text-slate-500">{n.type}</p>
                </li>
              ))
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
