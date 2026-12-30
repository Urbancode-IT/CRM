import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { BRAND_NAME } from '../constants/brand';
import { useTheme } from '../context/ThemeContext';
import BrandMark from './BrandMark';
import { NavIcon } from './icons';

const PIN_KEY = 'tusion_menu_pinned';
const MenuContext = createContext(null);

function readPinned() {
  try {
    return localStorage.getItem(PIN_KEY) === '1';
  } catch {
    return false;
  }
}

/** From this width the menu sits beside the page; below it, it is a drawer. */
function isWide() {
  return window.matchMedia('(min-width: 1024px)').matches;
}

/**
 * Frame shared by every signed-in portal: a tinted canvas that holds the menu,
 * with the page itself in a rounded panel. On small screens the menu is a drawer.
 */
export default function AppShell({ sidebar, menuOpen, onCloseMenu, header, children, tabBar = null }) {
  const { resolvedMode } = useTheme();
  // Wide screens: the menu is a narrow strip that opens while touched, unless pinned open.
  const [pinned, setPinned] = useState(readPinned);
  const [peek, setPeek] = useState(false);
  const menuRef = useRef(null);
  const hoverTimer = useRef(null);
  const touchStart = useRef(null);
  const rail = !pinned && !peek;

  function togglePinned() {
    const next = !pinned;
    setPinned(next);
    setPeek(false);
    try {
      localStorage.setItem(PIN_KEY, next ? '1' : '0');
    } catch {
      /* the menu still works, it just is not remembered */
    }
  }

  function onPointerEnter(e) {
    if (e.pointerType === 'touch' || pinned) return;
    // A short wait keeps the menu shut when the mouse only passes over it.
    hoverTimer.current = setTimeout(() => setPeek(true), 90);
  }

  function onPointerLeave(e) {
    if (e.pointerType === 'touch') return;
    clearTimeout(hoverTimer.current);
    setPeek(false);
  }

  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  // Touch has no "leave": touching anywhere outside closes the menu.
  useEffect(() => {
    if (!peek) return undefined;
    const onDown = (e) => {
      if (!menuRef.current?.contains(e.target)) setPeek(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [peek]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseMenu();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen, onCloseMenu]);

  // Touching empty space in the narrow menu, or a group that opens, opens it.
  function onMenuClick(e) {
    if (!rail || !isWide()) return;
    const control = e.target.closest('a, button, input');
    if (!control || control.hasAttribute('aria-expanded')) setPeek(true);
  }

  function onTouchEnd(e) {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || isWide()) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    if (dx < -60 && Math.abs(touch.clientY - start.y) < 50) onCloseMenu();
  }

  return (
    <MenuContext.Provider value={{ pinned, togglePinned }}>
      <div className={`app-surface app-shell ${resolvedMode === 'night' ? 'text-slate-100' : ''}`}>
        <div
          className={`fixed inset-0 z-40 bg-slate-950/50 transition-opacity lg:hidden ${
            menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
          onClick={onCloseMenu}
        />
        <div
          aria-hidden
          className={`hidden shrink-0 transition-[width] duration-200 lg:block ${pinned ? 'w-[17rem]' : 'w-20'}`}
        />
        <aside
          ref={menuRef}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
          onClick={onMenuClick}
          onMouseOver={(e) => {
            const link = e.target.closest('.side-link');
            if (link) link.title = rail && isWide() ? link.textContent.trim() : '';
          }}
          onTouchStart={(e) => {
            touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={onTouchEnd}
          className={`app-sidebar ${rail ? 'is-rail' : ''} transition-all duration-200 lg:visible lg:translate-x-0 ${
            peek ? 'lg:shadow-2xl' : 'lg:shadow-none'
          } ${menuOpen ? 'visible translate-x-0 max-lg:shadow-2xl' : 'invisible -translate-x-full'}`}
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
    </MenuContext.Provider>
  );
}

/** Opens the drawer on small screens. On wide screens it pins the menu open or lets it close by itself. */
export function MenuButton({ onClick, expanded }) {
  const { pinned, togglePinned } = useContext(MenuContext);
  const wideLabel = pinned ? 'Collapse menu' : 'Keep menu open';
  return (
    <>
      <button
        type="button"
        className="icon-btn -ml-1.5 lg:hidden"
        onClick={onClick}
        aria-label="Open menu"
        aria-expanded={expanded}
      >
        <NavIcon name="menu" className="h-5 w-5" />
      </button>
      <button
        type="button"
        className="icon-btn -ml-2.5 hidden lg:inline-flex"
        onClick={togglePinned}
        title={wideLabel}
        aria-label={wideLabel}
        aria-expanded={pinned}
      >
        <NavIcon name="menu" className="h-5 w-5" />
      </button>
    </>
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
  const { pinned, togglePinned } = useContext(MenuContext);
  const pinLabel = pinned ? 'Close sidebar' : 'Pin sidebar open';
  return (
    <div className="side-brand flex h-[4.75rem] shrink-0 items-center gap-3 px-5">
      <BrandMark className="h-10 w-10" />
      <div className="rail-hide min-w-0 flex-1">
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
      <button
        type="button"
        className="side-tool rail-hide hidden lg:inline-flex"
        onClick={togglePinned}
        title={pinLabel}
        aria-label={pinLabel}
      >
        <NavIcon name="chevron" className={`h-4 w-4 ${pinned ? 'rotate-90' : '-rotate-90'}`} />
      </button>
    </div>
  );
}
