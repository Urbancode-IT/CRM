import { BRAND_NAME } from '../constants/brand';
import { useTheme } from '../context/ThemeContext';
import BrandMark from './BrandMark';
import { NavIcon } from './icons';

/**
 * Frame shared by every signed-in portal: a tinted canvas that holds the menu,
 * with the page itself in a rounded panel. On small screens the menu is a drawer.
 */
export default function AppShell({ sidebar, menuOpen, onCloseMenu, header, children, tabBar = null }) {
  const { resolvedMode } = useTheme();
  return (
    <div className={`app-surface app-shell ${resolvedMode === 'night' ? 'text-slate-100' : ''}`}>
      <div
        className={`fixed inset-0 z-40 bg-slate-950/50 transition-opacity lg:hidden ${
          menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onCloseMenu}
      />
      <aside
        className={`app-sidebar transition duration-200 lg:visible lg:static lg:translate-x-0 ${
          menuOpen ? 'visible translate-x-0 shadow-2xl lg:shadow-none' : 'invisible -translate-x-full'
        }`}
      >
        {sidebar}
      </aside>
      <div className="app-panel">
        <header className="app-topbar">{header}</header>
        <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[1360px]">{children}</div>
        </main>
        {tabBar}
      </div>
    </div>
  );
}

export function MenuButton({ onClick, expanded }) {
  return (
    <button
      type="button"
      className="icon-btn -ml-1.5 lg:hidden"
      onClick={onClick}
      aria-label="Open menu"
      aria-expanded={expanded}
    >
      <NavIcon name="menu" className="h-5 w-5" />
    </button>
  );
}

/** Quick switch between day and night. The full choice (Auto) stays in Themes. */
export function ModeToggle() {
  const { resolvedMode, setModeId } = useTheme();
  const night = resolvedMode === 'night';
  const label = night ? 'Switch to day mode' : 'Switch to night mode';
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => setModeId(night ? 'day' : 'night')}
      title={label}
      aria-label={label}
    >
      <NavIcon name={night ? 'sun' : 'moon'} />
    </button>
  );
}

/** Logo row at the top of every menu. */
export function SidebarBrand({ subtitle, onClose }) {
  return (
    <div className="flex h-[4.75rem] shrink-0 items-center gap-3 px-5">
      <BrandMark className="h-10 w-10" />
      <div className="min-w-0 flex-1">
        <div className="font-display text-lg font-bold leading-tight">{BRAND_NAME}</div>
        {subtitle ? (
          <div className="truncate text-xs text-[color:var(--brand-sidebar-muted)]" title={subtitle}>
            {subtitle}
          </div>
        ) : null}
      </div>
      <button type="button" className="icon-btn lg:hidden" onClick={onClose} aria-label="Close menu">
        <NavIcon name="close" />
      </button>
    </div>
  );
}
