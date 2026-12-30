import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BRAND_NAME } from '../constants/brand';
import Avatar from './Avatar';
import { NavIcon } from './icons';

const MODE_ICONS = { day: 'sun', night: 'moon', auto: 'settings' };

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3 w-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      aria-hidden
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12l4.5 4.5L19 7" />
    </svg>
  );
}

function trialDaysLeft(user) {
  const end = user?.subscription?.currentPeriodEnd || user?.trialEndsAt;
  if (!end) return 14;
  const ms = new Date(end).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

export default function ThemeCustomize() {
  const { user, logout } = useAuth();
  const {
    customizeOpen,
    closeCustomize,
    themes,
    themeId,
    setThemeId,
    modeId,
    modes,
    setModeId,
    appearanceId,
    appearances,
    setAppearanceId,
    fontSizeId,
    fontSizes,
    setFontSizeId,
  } = useTheme();

  useEffect(() => {
    if (!customizeOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeCustomize();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [customizeOpen, closeCustomize]);

  if (!customizeOpen) return null;

  const planName = user?.subscription?.plan?.name || user?.planName || 'Trial';
  const planStatus = user?.subscription?.status || 'trialing';
  const isTrial = planStatus === 'trialing';
  const days = trialDaysLeft(user);
  const workspace = user?.tenant?.name || user?.instituteName || 'Workspace';
  const role = user?.role || user?.membership?.role || 'User';
  const email = user?.email || '';
  const selectedTheme = themes.find((t) => t.id === themeId);

  return (
    <div className="app-surface fixed inset-0 z-[110] flex justify-end">
      <button
        type="button"
        aria-label="Close account panel"
        className="absolute inset-0 bg-slate-950/50"
        onClick={closeCustomize}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Account and appearance"
        className="relative flex h-full w-full max-w-[380px] flex-col bg-white shadow-2xl sm:my-2.5 sm:mr-2.5 sm:h-[calc(100%-1.25rem)] sm:overflow-hidden sm:rounded-3xl"
      >
        {/* Profile */}
        <header className="border-b border-slate-200 px-5 pb-5 pt-4">
          <div className="mb-4 flex items-start justify-between gap-3">
            <p className="font-display text-lg font-bold text-slate-900">Account</p>
            <button
              type="button"
              onClick={closeCustomize}
              className="icon-btn -mr-2 -mt-2"
              aria-label="Close"
            >
              <NavIcon name="close" />
            </button>
          </div>

          <div className="flex items-center gap-3.5">
            <Avatar name={user?.name} className="h-12 w-12 text-base" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-semibold tracking-tight text-slate-900">
                {user?.name || 'Account'}
              </p>
              {email ? <p className="mt-0.5 truncate text-xs text-slate-500">{email}</p> : null}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="badge badge-neutral">{workspace}</span>
                <span className="badge badge-neutral capitalize">{role}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          {/* Plan */}
          <section className="border-b border-slate-100 px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Subscription</p>
                <p className="mt-1.5 font-display text-lg font-semibold tracking-tight text-slate-900">
                  {planName}
                </p>
                {isTrial ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Trial ends in <span className="font-semibold text-slate-800">{days} days</span>
                  </p>
                ) : (
                  <p className="mt-1 text-xs capitalize text-slate-500">{planStatus}</p>
                )}
              </div>
              <Link to="/app/billing" onClick={closeCustomize} className="btn btn-primary shrink-0">
                Upgrade
              </Link>
            </div>
            <Link
              to="/app/billing"
              onClick={closeCustomize}
              className="mt-3 inline-block text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
            >
              Compare plans
            </Link>
          </section>

          {/* Shortcuts */}
          <section className="border-b border-slate-100 px-5 py-4">
            <p className="mb-2.5 text-sm font-bold text-slate-900">Quick links</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { to: '/app', label: 'Dashboard', icon: 'home' },
                { to: '/app/modules', label: 'Modules', icon: 'grid' },
                { to: '/account', label: 'My account', icon: 'user' },
                { to: '/app/billing', label: 'Billing', icon: 'card' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={closeCustomize}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2.5 text-sm font-semibold text-slate-800 transition-colors hover:border-brand-300 hover:bg-brand-50"
                >
                  <span className="icon-tile h-8 w-8 rounded-lg" aria-hidden>
                    <NavIcon name={item.icon} className="h-4 w-4" />
                  </span>
                  {item.label}
                </Link>
              ))}
            </div>
          </section>

          {/* Appearance */}
          <section className="border-b border-slate-100 px-5 py-4">
            <p className="text-sm font-bold text-slate-900">Appearance</p>

            <p className="mb-2 mt-4 text-[13px] font-semibold text-slate-700">Display mode</p>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {modes.map((m) => {
                const active = m.id === modeId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeId(m.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[13px] font-medium transition ${
                      active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <NavIcon name={MODE_ICONS[m.id] || 'settings'} className="h-4 w-4" />
                    {m.name}
                  </button>
                );
              })}
            </div>

            <p className="mb-2 mt-4 text-[13px] font-semibold text-slate-700">Sidebar style</p>
            <div className="flex gap-2">
              {appearances.map((a) => {
                const active = appearanceId === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAppearanceId(a.id)}
                    className={`flex-1 rounded-xl border px-3 py-2.5 text-[13px] font-medium transition ${
                      active
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {a.name}
                  </button>
                );
              })}
            </div>

            <p className="mb-2 mt-4 text-[13px] font-semibold text-slate-700">
              Brand colour
              {selectedTheme ? (
                <span className="ml-1.5 font-normal text-slate-400">· {selectedTheme.name}</span>
              ) : null}
            </p>
            <div className="grid grid-cols-7 gap-2">
              {themes.map((t) => {
                const selected = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    title={t.name}
                    onClick={() => setThemeId(t.id)}
                    className="relative flex h-9 w-9 items-center justify-center rounded-full transition hover:opacity-90"
                    style={{
                      backgroundColor: t.swatch,
                      boxShadow: selected
                        ? `0 0 0 2px #fff, 0 0 0 3.5px ${t.swatch}`
                        : 'inset 0 0 0 1px rgba(15,23,42,0.12)',
                    }}
                    aria-label={t.name}
                    aria-pressed={selected}
                  >
                    {selected ? (
                      <span className="text-white">
                        <CheckIcon />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <p className="mb-2 mt-4 text-[13px] font-semibold text-slate-700">Text size</p>
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
              {fontSizes.map((f) => {
                const active = f.id === fontSizeId;
                return (
                  <button
                    key={f.id}
                    type="button"
                    title={f.description}
                    onClick={() => setFontSizeId(f.id)}
                    className={`rounded-lg px-1.5 py-2 text-[13px] font-medium transition ${
                      active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {f.name === 'Extra large' ? 'XL' : f.name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Help / session */}
          <section className="px-5 py-4">
            <p className="mb-3 text-sm font-bold text-slate-900">Session</p>
            <div className="space-y-1">
              <Link
                to="/account"
                onClick={closeCustomize}
                className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <span>Profile & security</span>
                <NavIcon name="chevron" className="h-4 w-4 -rotate-90" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  closeCustomize();
                  logout();
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
              >
                <span>Sign out</span>
                <NavIcon name="chevron" className="h-4 w-4 -rotate-90" />
              </button>
            </div>
          </section>
        </div>

        <footer className="border-t border-slate-100 px-5 py-3">
          <p className="text-center text-xs text-slate-500">
            {BRAND_NAME} · preferences saved on this device · Esc to close
          </p>
        </footer>
      </aside>
    </div>
  );
}
