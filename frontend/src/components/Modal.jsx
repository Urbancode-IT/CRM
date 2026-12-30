import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { NavIcon } from './icons';

export default function Modal({ open, title, children, onClose, footer, size = 'sm' }) {
  const panelRef = useRef(null);
  const previouslyFocused = useRef(null);
  // Callers pass inline handlers; a ref keeps re-renders from moving focus while someone types.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    previouslyFocused.current = document.activeElement;
    function onKey(e) {
      if (e.key === 'Escape') onCloseRef.current?.();
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previouslyFocused.current && typeof previouslyFocused.current.focus === 'function') {
        previouslyFocused.current.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    (panel?.querySelector('input,textarea,select') || panel?.querySelector('button'))?.focus();
  }, [open]);

  if (!open) return null;

  const width = size === 'md' ? 'sm:max-w-xl' : size === 'lg' ? 'sm:max-w-3xl' : 'sm:max-w-md';

  // Rendered on the body so a transformed parent (the phone menu) cannot clip it.
  return createPortal(
    <div className="app-surface fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-slate-950/50"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title || undefined}
        className={`relative w-full ${width} flex max-h-[92dvh] flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl`}
      >
        {title ? (
          <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
            <h2 id={titleId} className="font-display text-lg font-bold text-slate-900">
              {title}
            </h2>
            <button type="button" onClick={onClose} className="icon-btn -mr-2" aria-label="Close">
              <NavIcon name="close" />
            </button>
          </div>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-1 sm:px-6">{children}</div>
        {footer ? (
          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 px-5 py-4 sm:px-6">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
