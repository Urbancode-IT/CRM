import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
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

const NAV = [
  { to: '/platform', label: 'Overview', end: true },
  { to: '/platform/clients', label: 'Clients' },
  { to: '/platform/plans', label: 'Plans' },
  { to: '/platform/modules', label: 'Modules' },
  { to: '/platform/subscriptions', label: 'Subscriptions' },
  { to: '/platform/usage', label: 'Usage' },
  { to: '/platform/integrations', label: 'Integrations' },
  { to: '/platform/databases', label: 'Databases' },
  { to: '/platform/billing', label: 'Billing' },
  { to: '/platform/invoices', label: 'Invoices' },
  { to: '/platform/support', label: 'Support' },
  { to: '/platform/audit', label: 'Audit logs' },
  { to: '/platform/settings', label: 'Settings' },
];

export default function PlatformApp() {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (!user) return <Navigate to="/login?next=/platform" replace />;
  if (!user.isSuperAdmin) return <Navigate to="/app" replace />;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
      <aside className="flex h-full w-60 shrink-0 flex-col border-r border-slate-200 bg-[#0b1c2e] text-white">
        <div className="shrink-0 p-4 pb-2 text-sm font-semibold tracking-wide">UrbanCode · Tusion</div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-4 pb-2">
          <div className="flex flex-col gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-white/15' : 'text-slate-300 hover:bg-white/10'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
        <div className="shrink-0 space-y-2 border-t border-white/10 p-4">
          <NavLink to="/app" className="block text-xs text-slate-400 underline">
            Open client CRM
          </NavLink>
          <NavLink to="/owner-rent" className="block text-xs text-slate-400 underline">
            Owner rent vault
          </NavLink>
        </div>
      </aside>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-6">
        <Routes>
          <Route index element={<PlatformOverview />} />
          <Route path="clients" element={<PlatformClients />} />
          <Route path="clients/:id" element={<PlatformClientDetail />} />
          <Route path="plans" element={<PlatformPlans />} />
          <Route path="modules" element={<PlatformModules />} />
          <Route
            path="subscriptions"
            element={<PlatformSimpleList title="Subscriptions" endpoint="/platform/subscriptions" dataKey="subscriptions" />}
          />
          <Route path="usage" element={<PlatformSimpleList title="Usage" endpoint="/platform/usage" dataKey="usage" />} />
          <Route
            path="integrations"
            element={<PlatformSimpleList title="Integrations" endpoint="/platform/integrations" dataKey="integrations" />}
          />
          <Route path="databases" element={<PlatformDatabases />} />
          <Route path="billing" element={<PlatformBilling />} />
          <Route
            path="invoices"
            element={<PlatformSimpleList title="Invoices" endpoint="/platform/invoices" dataKey="invoices" />}
          />
          <Route path="support" element={<PlatformSupport />} />
          <Route path="audit" element={<PlatformSimpleList title="Audit logs" endpoint="/platform/audit-logs" dataKey="logs" />} />
          <Route path="settings" element={<PlatformSettings />} />
        </Routes>
      </main>
    </div>
  );
}
