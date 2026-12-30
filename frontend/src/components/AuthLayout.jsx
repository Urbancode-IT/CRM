import { Link } from 'react-router-dom';
import { BRAND_NAME } from '../constants/brand';
import BrandMark from './BrandMark';
import { NavIcon } from './icons';

const POINTS = [
  {
    icon: 'check',
    title: 'Mark attendance in one tap',
    body: 'Present, late, absent or holiday for a whole batch.',
  },
  { icon: 'card', title: 'Collect fees on time', body: 'See who has paid, who is due, and send a UPI link.' },
  {
    icon: 'heart',
    title: 'Keep parents informed',
    body: 'Fees, attendance and homework in their own portal.',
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
      <aside className="m-3 hidden w-[44%] max-w-2xl flex-col justify-between rounded-3xl bg-brand-800 p-12 text-white lg:flex">
        <p className="font-display text-4xl font-bold leading-[1.15] tracking-tight xl:text-5xl">
          Students, attendance and fees, all in one place.
        </p>
        <ul className="space-y-7">
          {POINTS.map((point) => (
            <li key={point.title} className="flex gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                <NavIcon name={point.icon} className="h-[22px] w-[22px]" />
              </span>
              <span>
                <span className="block text-lg font-semibold">{point.title}</span>
                <span className="mt-0.5 block text-[15px] text-white/75">{point.body}</span>
              </span>
            </li>
          ))}
        </ul>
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
