import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { postAuthPath } from '../utils/postAuthPath';
import BrandMark from '../components/BrandMark';
import { NavIcon } from '../components/icons';
import { BRAND_NAME, BRAND_TAGLINE } from '../constants/brand';

const FEATURES = [
  {
    icon: 'users',
    title: 'Manage students',
    body: 'Keep class batches, contacts, and parent details organised.',
  },
  {
    icon: 'card',
    title: 'Track fees',
    body: 'See monthly fee collected, pending, and overdue at a glance.',
  },
  {
    icon: 'check',
    title: 'Mark attendance',
    body: 'Record daily presence and follow up on absences quickly.',
  },
];

const SAMPLE_ROWS = [
  { batch: 'Batch A, 6 PM', width: '92%', value: '23 / 25' },
  { batch: 'Batch B, 7 PM', width: '80%', value: '16 / 20' },
  { batch: 'Batch C, 5 PM', width: '100%', value: '18 / 18' },
];

export default function Home() {
  const { user, loading } = useAuth();
  const loggedIn = !loading && user;
  const appTo = loggedIn ? postAuthPath(user) : '/login';
  const openLabel = user?.isSuperAdmin ? 'Open Super Admin' : 'Open dashboard';

  return (
    <div className="app-surface min-h-dvh overflow-x-hidden bg-brand-50 text-slate-800">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <BrandMark className="h-10 w-10" />
          <span className="font-display text-xl font-bold text-slate-900">{BRAND_NAME}</span>
        </div>
        <div className="flex items-center gap-2">
          {loggedIn ? (
            <Link to={appTo} className="btn btn-primary">
              {openLabel}
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary hidden sm:inline-flex">
                Start free trial
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-28 lg:pt-20">
        <div>
          <h1 className="animate-fade-up font-display text-5xl font-bold leading-[1.05] tracking-tight text-slate-900 sm:text-6xl">
            Run your tuition class without the chaos.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">
            {BRAND_TAGLINE}. Track students, attendance, fees, and tasks in one workspace.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link to={loggedIn ? appTo : '/register'} className="btn btn-primary min-h-[3rem] px-6 text-base">
              {loggedIn ? openLabel : 'Start free trial'}
            </Link>
            {!loggedIn ? (
              <Link to="/login" className="btn btn-secondary min-h-[3rem] px-6 text-base">
                Login
              </Link>
            ) : null}
            <Link to="/parent" className="btn btn-ghost min-h-[3rem] px-4 text-base">
              Parent portal
            </Link>
          </div>
        </div>

        {/* Sample of the dashboard, for illustration only */}
        <div
          aria-hidden
          className="card animate-fade-up-delay rounded-3xl p-6 shadow-xl shadow-brand-900/5 sm:p-8"
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-xl font-bold text-slate-900">Today</span>
            <span className="badge badge-good">Attendance marked</span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4">
            <div>
              <div className="text-sm text-slate-500">Collected</div>
              <div className="mt-1 text-3xl font-bold tracking-tight text-slate-900">₹72,000</div>
            </div>
            <div>
              <div className="text-sm text-slate-500">Pending</div>
              <div className="mt-1 text-3xl font-bold tracking-tight text-slate-900">₹28,000</div>
            </div>
          </div>
          <div className="mt-7 space-y-5 border-t border-slate-100 pt-6">
            {SAMPLE_ROWS.map((row) => (
              <div key={row.batch}>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-slate-900">{row.batch}</span>
                  <span className="text-slate-500">{row.value} present</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: row.width }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      <section id="how" className="bg-white py-16 lg:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 md:grid-cols-3">
          {FEATURES.map((item) => (
            <div key={item.title}>
              <span className="icon-tile h-12 w-12 rounded-2xl">
                <NavIcon name={item.icon} className="h-[22px] w-[22px]" />
              </span>
              <h2 className="mt-4 font-display text-xl font-bold text-slate-900">{item.title}</h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
