import { Link } from 'react-router-dom';
import { BRAND_NAME } from '../constants/brand';
import BrandMark from './BrandMark';
import { NavIcon } from './icons';

const POINTS = [
  {
    icon: 'check',
    title: 'Attendance management',
    body: 'Record daily attendance for students and staff, batch by batch.',
  },
  {
    icon: 'card',
    title: 'Fee management',
    body: 'Track paid, pending and overdue fees, and issue receipts.',
  },
  {
    icon: 'heart',
    title: 'Parent communication',
    body: 'Give parents secure access to fees, attendance and homework.',
  },
];

/** Split page for signing in and setting up: form on one side, what the product does on the other. */
export default function AuthLayout({ title, subtitle, action, children, wide = false }) {
  return (
    <div className="app-surface flex min-h-dvh bg-white text-slate-800">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 px-5 py-5 sm:px-10">
          <Link to="/" className="flex items-center gap-3">
            <BrandMark className="h-10 w-10" />
            <span className="font-display text-xl font-bold text-slate-900">{BRAND_NAME}</span>
          </Link>
          {action}
        </header>
        <main className="flex flex-1 items-center justify-center px-5 pb-14 pt-6 sm:px-10">
          <div className={`w-full ${wide ? 'max-w-xl' : 'max-w-[26rem]'}`}>
            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {title}
            </h1>
            {subtitle ? (
              <p className="mb-8 mt-2 text-[15px] text-slate-500">{subtitle}</p>
            ) : (
              <div className="mb-8" />
            )}
            {children}
          </div>
        </main>
      </div>
      <aside className="sticky top-3 m-3 hidden h-[calc(100dvh-1.5rem)] w-[44%] max-w-2xl flex-col overflow-y-auto rounded-3xl bg-brand-800 px-12 py-8 text-white lg:flex xl:px-16">
        <div className="my-auto max-w-lg">
          <p className="font-display text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
            One workspace to manage your institute.
          </p>
          <p className="mt-4 text-base leading-relaxed text-white/80">
            Student records, attendance, fees and parent communication, organised in one system for your whole
            team.
          </p>
          <ul className="mt-8 border-t border-white/15">
            {POINTS.map((point) => (
              <li key={point.title} className="flex items-start gap-4 border-b border-white/15 py-4">
                <NavIcon name={point.icon} className="mt-0.5 h-[22px] w-[22px] shrink-0 text-white/80" />
                <span>
                  <span className="block text-base font-semibold">{point.title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-white/75">{point.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

/** Single-column page for people without an account: parents, trial bookings, forms, check-in. */
export function PublicLayout({ eyebrow, title, subtitle, icon, children }) {
  return (
    <div className="app-surface min-h-dvh bg-brand-50 px-4 py-6 text-slate-800 sm:py-10">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <BrandMark className="h-8 w-8" />
          <span className="font-display text-lg font-bold text-slate-900">{BRAND_NAME}</span>
        </div>
        <main className="card rounded-3xl p-6 sm:p-8">
          <div className="mb-6 flex items-start gap-4">
            {icon ? (
              <span className="icon-tile h-12 w-12 rounded-2xl" aria-hidden>
                <NavIcon name={icon} className="h-[22px] w-[22px]" />
              </span>
            ) : null}
            <div className="min-w-0">
              {eyebrow ? <p className="text-sm font-semibold text-brand-700">{eyebrow}</p> : null}
              <h1 className="page-title break-words">{title}</h1>
              {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
            </div>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

export function DoneMessage({ title, children }) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
        <NavIcon name="check" className="h-8 w-8" />
      </span>
      <p className="mt-4 text-lg font-bold text-slate-900">{title}</p>
      {children ? <p className="mt-1 text-sm text-slate-500">{children}</p> : null}
    </div>
  );
}
