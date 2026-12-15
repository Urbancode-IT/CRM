export default function KeyboardShortcutsHelp({ open, onClose }) {
  if (!open) return null;

  const rows = [
    ['g then h', 'Go to Home / Dashboard'],
    ['g then s', 'Go to Students'],
    ['g then p', 'Go to Payments'],
    ['g then a', 'Go to Attendance'],
    ['/', 'Focus search (where available)'],
    ['?', 'Open this shortcuts help'],
    ['Esc', 'Close dialogs / panels'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">Keyboard shortcuts</h3>
          <button type="button" className="text-slate-400 hover:text-slate-700" onClick={onClose}>
            ✕
          </button>
        </div>
        <ul className="space-y-2">
          {rows.map(([keys, label]) => (
            <li key={keys} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-600">{label}</span>
              <kbd className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-700">
                {keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
