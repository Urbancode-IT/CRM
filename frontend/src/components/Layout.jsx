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

export default function Layout() {
  const { user, logout } = useAuth();
  const { openCustomize, resolvedMode, colors } = useTheme();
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

  return (
    <div
      className={`flex h-screen ${night ? 'bg-slate-900' : ''}`}
      style={night ? undefined : { backgroundColor: colors?.[50] || '#eef4ff' }}
    >
      <Sidebar user={user} logout={logout} open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className={`flex items-center justify-between border-b px-4 py-3 sm:px-6 ${
            night ? 'border-white/10 bg-slate-950' : 'bg-white'
          }`}
          style={night ? undefined : { borderColor: colors?.[100] || '#dce8ff' }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              className={`rounded-md border px-2 py-1 text-sm lg:hidden ${
                night ? 'border-white/15 text-slate-100' : 'border-brand-200 text-slate-900'
              }`}
              onClick={() => setMenuOpen(true)}
            >
              Menu
            </button>
            <div className={`text-sm font-medium ${night ? 'text-slate-100' : 'text-slate-900'}`}>
              {headerLabel}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {branches.length > 0 ? (
              <select
                aria-label="Active branch"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className={`mr-1 max-w-[140px] rounded-md border px-2 py-1 text-xs ${
                  night ? 'border-white/15 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-800'
                }`}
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
              <Link
                to="/platform"
                className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                  night ? 'text-slate-300 hover:bg-white/10' : 'text-slate-500 hover:bg-brand-50'
                }`}
              >
                Platform
              </Link>
            ) : null}
            <NotificationBell night={night} />
            <Link
              to="/account?section=settings"
              className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                night ? 'text-slate-300 hover:bg-white/10' : 'text-slate-500 hover:bg-brand-50'
              }`}
              title="Personal settings"
            >
              Settings
            </Link>
            <Link
              to="/account"
              className={`rounded-lg px-2 py-1 text-sm font-medium transition ${
                night ? 'text-slate-100 hover:bg-white/10' : 'text-slate-900 hover:bg-brand-50'
              }`}
              title="My Account"
            >
              {user?.name}
            </Link>
            <button
              type="button"
              onClick={openCustomize}
              className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                night ? 'text-slate-300 hover:bg-white/10' : 'text-slate-500 hover:bg-brand-50'
              }`}
              title="Themes"
            >
              Theme
            </button>
          </div>
        </header>
        <main className={`flex-1 overflow-y-auto p-4 sm:p-6 ${night ? 'text-slate-100' : ''}`}>
          <Outlet />
        </main>
      </div>
      <PwaInstallPrompt />
      <KeyboardShortcutsHelp open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
