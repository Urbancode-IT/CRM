import { useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { BRAND_NAME } from '../../constants/brand';
import BrandMark from '../../components/BrandMark';
import { NavIcon } from '../../components/icons';
import PlatformOverview from './PlatformOverview';
import PlatformClients from './PlatformClients';
import PlatformPlans from './PlatformPlans';
import PlatformModules from './PlatformModules';
import PlatformSimpleList from './PlatformSimpleList';
import PlatformSupport from './PlatformSupport';
import PlatformClientDetail from './PlatformClientDetail';
import PlatformDatabases from './PlatformDatabases';
import PlatformSettings from './PlatformSettings';
import PlatformBilling from './PlatformBilling';

const NAV_GROUPS = [
  {
    label: 'Business',
    items: [
      { to: '/platform', label: 'Overview', icon: 'gauge', end: true },
      { to: '/platform/clients', label: 'Clients', icon: 'building' },
      { to: '/platform/support', label: 'Support', icon: 'help' },
    ],
  },
  {
    label: 'Plans and revenue',
    items: [
      { to: '/platform/plans', label: 'Plans', icon: 'layers' },
      { to: '/platform/modules', label: 'Modules', icon: 'grid' },
      { to: '/platform/subscriptions', label: 'Subscriptions', icon: 'sync' },
      { to: '/platform/billing', label: 'Billing', icon: 'card' },
      { to: '/platform/invoices', label: 'Invoices', icon: 'receipt' },
      { to: '/platform/usage', label: 'Usage', icon: 'chart' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/platform/integrations', label: 'Integrations', icon: 'plug' },
      { to: '/platform/databases', label: 'Databases', icon: 'database' },
      { to: '/platform/audit', label: 'Audit logs', icon: 'list' },
      { to: '/platform/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export default function PlatformApp() {
  const { user, loading, logout } = useAuth();
  const { colors, resolvedMode } = useTheme();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  if (loading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login?next=/platform" replace />;
  if (!user.isSuperAdmin) return <Navigate to="/app" replace />;

  const night = resolvedMode === 'night';
  const current = NAV_ITEMS.find((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)));
  const closeMenu = () => setMenuOpen(false);
  const footerLink =
    'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 lg:py-1.5 text-left text-[13px] font-medium transition hover:bg-[var(--brand-sidebar-hover)]';

  return (
    <div
      className={`app-surface flex h-dvh overflow-hidden text-slate-900 ${night ? 'bg-[#0b1422]' : 'bg-slate-50'}`}
    >
      <div
        className={`fixed inset-0 z-40 bg-slate-900/50 transition lg:hidden ${menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={closeMenu}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col transition lg:visible lg:static lg:translate-x-0 ${
          menuOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
        style={{ backgroundColor: colors.sidebar, color: colors.sidebarText }}
      >
        <div className="flex h-14 shrink-0 items-center gap-2.5 px-4">
          <BrandMark className="h-8 w-8" color={colors[600]} />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold leading-tight">{BRAND_NAME}</div>
            <div className="text-xs" style={{ color: colors.sidebarMuted }}>
              Super Admin
            </div>
          </div>
          <button type="button" className="rounded p-1 lg:hidden" onClick={closeMenu} aria-label="Close menu">
            <NavIcon name="close" />
          </button>
        </div>
        <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto px-2.5 py-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 pb-1 text-xs font-semibold" style={{ color: colors.sidebarMuted }}>
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={closeMenu}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 lg:py-1.5 text-[13px] font-medium transition ${
                        isActive ? 'bg-brand-600 text-white' : 'hover:bg-[var(--brand-sidebar-hover)]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span style={{ color: isActive ? '#ffffff' : colors.sidebarMuted }}>
                          <NavIcon name={item.icon} />
                        </span>
                        {item.label}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="shrink-0 space-y-0.5 border-t border-slate-500/20 p-2.5">
          <Link to="/app" className={footerLink}>
            <NavIcon name="external" />
            Open client CRM
          </Link>
          <Link to="/owner-rent" className={footerLink}>
            <NavIcon name="receipt" />
            Owner rent vault
          </Link>
          <button type="button" onClick={logout} className={footerLink}>
            <NavIcon name="logout" />
            Log out
          </button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className={`flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6 ${
            night ? 'border-white/10 bg-[#0f1a2b]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="-ml-2 inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <NavIcon name="menu" className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold text-slate-900">{current?.label || 'Super Admin'}</span>
          </div>
          <Link
            to="/account"
            className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
            title="My Account"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs text-white">
              {(user.name || 'U').slice(0, 1).toUpperCase()}
            </span>
            <span className="hidden max-w-[12rem] truncate sm:inline">{user.name}</span>
          </Link>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1400px]">
            <Routes>
              <Route index element={<PlatformOverview />} />
              <Route path="clients" element={<PlatformClients />} />
              <Route path="clients/:id" element={<PlatformClientDetail />} />
              <Route path="plans" element={<PlatformPlans />} />
              <Route path="modules" element={<PlatformModules />} />
              <Route
                path="subscriptions"
                element={
                  <PlatformSimpleList
                    title="Subscriptions"
                    endpoint="/platform/subscriptions"
                    dataKey="subscriptions"
                  />
                }
              />
              <Route
                path="usage"
                element={<PlatformSimpleList title="Usage" endpoint="/platform/usage" dataKey="usage" />}
              />
              <Route
                path="integrations"
                element={
                  <PlatformSimpleList title="Integrations" endpoint="/platform/integrations" dataKey="integrations" />
                }
              />
              <Route path="databases" element={<PlatformDatabases />} />
              <Route path="billing" element={<PlatformBilling />} />
              <Route
                path="invoices"
                element={<PlatformSimpleList title="Invoices" endpoint="/platform/invoices" dataKey="invoices" />}
              />
              <Route path="support" element={<PlatformSupport />} />
              <Route
                path="audit"
                element={<PlatformSimpleList title="Audit logs" endpoint="/platform/audit-logs" dataKey="logs" />}
              />
              <Route path="settings" element={<PlatformSettings />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  );
}
