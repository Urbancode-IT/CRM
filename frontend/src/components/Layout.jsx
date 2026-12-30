import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BRAND_NAME } from '../constants/brand';
import Sidebar from './Sidebar';
import PwaInstallPrompt from './PwaInstallPrompt';
import KeyboardShortcutsHelp from './KeyboardShortcutsHelp';
import useBranches from '../hooks/useBranches';
import NotificationBell from './NotificationBell';
import { NavIcon } from './icons';

export default function Layout() {
  const { user, logout } = useAuth();
  const { openCustomize, resolvedMode } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const { branches, branchId, setBranchId } = useBranches();
  const night = resolvedMode === 'night';
  const onPlatformAdmin = location.pathname.startsWith('/app/admin');
  const headerLabel = onPlatformAdmin
    ? `${BRAND_NAME} · Platform`
    : user?.tenant?.name || user?.instituteName || 'Workspace';

  useEffect(() => {
    let pending = '';
    function onKey(e) {
      if (e.target?.closest?.('input, textarea, select, [contenteditable=true]')) return;
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (e.key === 'Escape') setShortcutsOpen(false);
      if (e.key === 'g') {
        pending = 'g';
        setTimeout(() => {
          pending = '';
        }, 800);
        return;
      }
      if (pending === 'g') {
        const map = { h: '/app', s: '/app/students', p: '/app/payments', a: '/app/attendance' };
        if (map[e.key]) {
          e.preventDefault();
          navigate(map[e.key]);
        }
        pending = '';
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const iconBtn = `inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${
    night ? 'text-slate-300 hover:bg-white/10' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
  }`;
  const initial = (user?.name || 'U').slice(0, 1).toUpperCase();

  return (
    <div className={`app-surface flex h-dvh ${night ? 'bg-[#0b1422]' : 'bg-slate-50'}`}>
      <Sidebar user={user} logout={logout} open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className={`flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6 ${
            night ? 'border-white/10 bg-[#0f1a2b]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className={`${iconBtn} -ml-2 lg:hidden`}
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <NavIcon name="menu" className="h-5 w-5" />
            </button>
            <div className={`truncate text-sm font-semibold ${night ? 'text-slate-100' : 'text-slate-900'}`}>
              {headerLabel}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {branches.length > 0 ? (
              <select
                aria-label="Active branch"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="input input-sm mr-1 max-w-[140px]"
                title="Filter branch (Students page uses this)"
              >
                <option value="">All branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            ) : null}
            {user?.isSuperAdmin ? (
              <Link to="/platform" className="btn btn-secondary btn-sm mr-1" title="Open Super Admin">
                <NavIcon name="shield" className="h-4 w-4" />
                <span className="hidden sm:inline">Super Admin</span>
              </Link>
            ) : null}
            <NotificationBell night={night} />
            <button type="button" onClick={openCustomize} className={iconBtn} title="Themes" aria-label="Themes">
              <NavIcon name="palette" />
            </button>
            <Link
              to="/account?section=settings"
              className={`${iconBtn} hidden sm:inline-flex`}
              title="Personal settings"
              aria-label="Personal settings"
            >
              <NavIcon name="settings" />
            </Link>
            <Link
              to="/account"
              className={`ml-1 flex items-center gap-2 rounded-lg py-1 pl-1 pr-1 text-sm font-semibold transition sm:pr-2 ${
                night ? 'text-slate-100 hover:bg-white/10' : 'text-slate-900 hover:bg-slate-100'
              }`}
              title="My Account"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs text-white">
                {initial}
              </span>
              <span className="hidden max-w-[10rem] truncate md:inline">{user?.name}</span>
            </Link>
          </div>
        </header>
        <main className={`flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 ${night ? 'text-slate-100' : ''}`}>
          <div className="mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
      <PwaInstallPrompt />
      <KeyboardShortcutsHelp open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
