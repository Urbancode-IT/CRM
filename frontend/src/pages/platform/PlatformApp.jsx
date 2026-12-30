import { useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { PLATFORM_NAV } from '../../constants/navigation';
import AppShell, { MenuButton, ModeToggle, SidebarBrand } from '../../components/AppShell';
import Avatar from '../../components/Avatar';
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

export default function PlatformApp() {
  const { user, loading, logout } = useAuth();
  const { openCustomize } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  if (loading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login?next=/platform" replace />;
  if (!user.isSuperAdmin) return <Navigate to="/app" replace />;

  const closeMenu = () => setMenuOpen(false);

  return (
    <AppShell
      menuOpen={menuOpen}
      onCloseMenu={closeMenu}
      sidebar={
        <>
          <SidebarBrand subtitle="Super Admin" onClose={closeMenu} />
          <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
            {PLATFORM_NAV.map((group) => (
              <div key={group.label}>
                <p className="side-heading py-1.5">{group.label}</p>
                <div className="mt-1 space-y-0.5">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={closeMenu}
                      className={({ isActive }) => `side-link ${isActive ? 'is-active' : ''}`}
                    >
                      <NavIcon name={item.icon} />
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <div className="shrink-0 space-y-0.5 border-t border-slate-500/15 p-3">
            <Link to="/app" className="side-link">
              <NavIcon name="external" />
              Open client CRM
            </Link>
            <Link to="/owner-rent" className="side-link">
              <NavIcon name="receipt" />
              Owner rent vault
            </Link>
            <button type="button" onClick={logout} className="side-link">
              <NavIcon name="logout" />
              Log out
            </button>
          </div>
        </>
      }
      header={
        <>
          <div className="flex min-w-0 items-center gap-2">
            <MenuButton onClick={() => setMenuOpen(true)} expanded={menuOpen} />
            <span className="badge badge-neutral">
              <NavIcon name="shield" className="h-3.5 w-3.5" />
              Super Admin
            </span>
          </div>
          <div className="flex items-center gap-1">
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
            <Link
              to="/account"
              className="ml-1 flex items-center gap-2.5 rounded-full text-sm font-semibold text-slate-900"
              title="My Account"
            >
              <Avatar name={user.name} />
              <span className="hidden max-w-[12rem] truncate sm:inline">{user.name}</span>
            </Link>
          </div>
        </>
      }
    >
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
            <PlatformSimpleList
              title="Integrations"
              endpoint="/platform/integrations"
              dataKey="integrations"
            />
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
    </AppShell>
  );
}
