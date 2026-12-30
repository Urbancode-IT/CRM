import Modal from './Modal';

export default function KeyboardShortcutsHelp({ open, onClose }) {
  const rows = [
    ['g then h', 'Go to Home / Dashboard'],
    ['g then s', 'Go to Students'],
    ['g then p', 'Go to Payments'],
    ['g then a', 'Go to Attendance'],
    ['Ctrl K', 'Search pages and students'],
    ['?', 'Open this shortcuts help'],
    ['Esc', 'Close dialogs / panels'],
  ];

  return (
    <Modal open={open} title="Keyboard shortcuts" onClose={onClose}>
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
    </Modal>
  );
}
