const TONES = {
  good: ['active', 'connected', 'paid', 'present', 'completed', 'success', 'enabled', 'resolved', 'ready', 'healthy'],
  info: ['trial', 'trialing', 'in_progress', 'open', 'invited', 'created'],
  warning: ['pending', 'partial', 'past_due', 'grace', 'late', 'invitation_sent', 'untested'],
  critical: ['suspended', 'expired', 'cancelled', 'canceled', 'failed', 'error', 'overdue', 'absent', 'disconnected'],
};

// Full class names, so Tailwind's content scan keeps them in the build.
export const BADGE_CLASS = {
  neutral: 'badge badge-neutral',
  good: 'badge badge-good',
  info: 'badge badge-info',
  warning: 'badge badge-warning',
  critical: 'badge badge-critical',
};

/** Colour is always paired with the status text, so meaning never rides on colour alone. */
export default function StatusBadge({ status, label }) {
  const key = String(status ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!key) return <span className="text-slate-400">—</span>;
  const tone = Object.keys(TONES).find((t) => TONES[t].includes(key)) || 'neutral';
  const text = label || String(status).replace(/_/g, ' ');
  return (
    <span className={BADGE_CLASS[tone]}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      <span className="inline-block first-letter:uppercase">{text}</span>
    </span>
  );
}
