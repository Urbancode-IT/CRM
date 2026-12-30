import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ICON_BY_PATH, isPathEnabled } from '../constants/navigation';
import AppShell, { MenuButton, ModeToggle } from './AppShell';
import Avatar from './Avatar';
import QuickSearch from './QuickSearch';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [enabledModules, setEnabledModules] = useState(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const { branches, branchId, setBranchId } = useBranches();
  const night = resolvedMode === 'night';
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    let pending = '';
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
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
    <>
      <AppShell
        menuOpen={menuOpen}
        onCloseMenu={closeMenu}
        sidebar={
          <Sidebar user={user} logout={logout} onClose={closeMenu} onEnabledModules={setEnabledModules} />
        }
        header={
          <>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <MenuButton onClick={() => setMenuOpen(true)} expanded={menuOpen} />
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search pages and students"
                className="icon-btn md:hidden"
              >
                <NavIcon name="search" />
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="hidden h-10 w-full max-w-sm items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-500 transition-colors hover:border-slate-300 md:flex"
              >
                <NavIcon name="search" className="h-4 w-4" />
                <span className="flex-1 truncate text-left">Search pages and students</span>
                <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 font-sans text-xs text-slate-500">
                  Ctrl K
                </kbd>
              </button>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {branches.length > 0 ? (
                <select
                  aria-label="Active branch"
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="input input-sm mr-1 max-w-[110px] sm:max-w-[160px]"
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
                  className="btn btn-secondary btn-sm mr-1"
                  title="Open Super Admin"
                  aria-label="Open Super Admin"
                >
                  <NavIcon name="shield" className="h-4 w-4" />
                  <span className="hidden sm:inline">Super Admin</span>
                </Link>
              ) : null}
              <NotificationBell night={night} />
              <span className="hidden sm:contents">
                <ModeToggle />
                <button
                  type="button"
                  onClick={openCustomize}
                  className="icon-btn"
                  title="Themes"
                  aria-label="Themes"
                >
                  <NavIcon name="palette" />
                </button>
              </span>
              <Link to="/account" className="ml-1 rounded-full" title="My Account" aria-label="My Account">
                <Avatar name={user?.name} />
              </Link>
            </div>
          </>
        }
        tabBar={
          <PhoneTabBar enabledModules={enabledModules} menuOpen={menuOpen} onMenu={() => setMenuOpen(true)} />
        }
      >
        <Outlet />
      </AppShell>
      <QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} enabledModules={enabledModules} />
      <PwaInstallPrompt />
      <KeyboardShortcutsHelp open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </>
  );
}

const PHONE_TABS = [
  { to: '/app', label: 'Home' },
  { to: '/app/students', label: 'Students' },
  { to: '/app/attendance', label: 'Attendance' },
  { to: '/app/payments', label: 'Fees' },
];

/** Thumb-reach navigation for phones. The full menu stays one tap away. */
function PhoneTabBar({ enabledModules, menuOpen, onMenu }) {
  const item =
    'flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors';
  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 gap-1 border-t border-slate-200 bg-white px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:hidden"
    >
      {PHONE_TABS.filter((tab) => isPathEnabled(tab.to, enabledModules)).map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === '/app'}
          className={({ isActive }) => `${item} ${isActive ? 'text-brand-700' : 'text-slate-500'}`}
        >
          <NavIcon name={ICON_BY_PATH[tab.to]} className="h-5 w-5" />
          {tab.label}
        </NavLink>
      ))}
      <button type="button" onClick={onMenu} aria-expanded={menuOpen} className={`${item} text-slate-500`}>
        <NavIcon name="menu" className="h-5 w-5" />
        More
      </button>
    </nav>
  );
}
