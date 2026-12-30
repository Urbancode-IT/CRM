const TONES = [
  'bg-teal-100 text-teal-800',
  'bg-amber-100 text-amber-800',
  'bg-sky-100 text-sky-800',
  'bg-rose-100 text-rose-800',
  'bg-lime-100 text-lime-800',
  'bg-orange-100 text-orange-800',
];

export function initialsOf(name) {
  const words = String(name || '?')
    .trim()
    .split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return (
    letters
      .map((w) => Array.from(w)[0] || '')
      .join('')
      .toUpperCase() || '?'
  );
}

/** Initials disc. The tone comes from the name, so a person keeps the same colour on every page. */
export default function Avatar({ name, className = 'h-9 w-9 text-xs' }) {
  let hash = 0;
  for (const ch of String(name || '')) hash = (hash * 31 + ch.codePointAt(0)) % 9973;
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${className} ${TONES[hash % TONES.length]}`}
    >
      {initialsOf(name)}
    </span>
  );
}

/** Avatar with a name (or link) and an optional second line, for table cells and list rows. */
export function NameCell({ name, sub, children }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} />
      <div className="min-w-0">
        <div className="font-semibold text-slate-900">{children || name}</div>
        {sub ? <div className="text-xs text-slate-500">{sub}</div> : null}
      </div>
    </div>
  );
}
