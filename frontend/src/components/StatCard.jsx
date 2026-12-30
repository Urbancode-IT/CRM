import { BADGE_CLASS } from './StatusBadge';

// Status colour is always paired with a text label, so meaning never rides on colour alone.
const STATUS = {
  good: { tone: 'good', text: 'On track' },
  warning: { tone: 'warning', text: 'Needs attention' },
  critical: { tone: 'critical', text: 'Action needed' },
};

export default function StatCard({ label, value, sublabel, status = 'neutral' }) {
  const badge = STATUS[status];
  return (
    <div className="card p-4">
      <div className="text-xs font-semibold text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value ?? '—'}</div>
      {sublabel || badge ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          {badge ? <span className={BADGE_CLASS[badge.tone]}>{badge.text}</span> : null}
          {sublabel}
        </div>
      ) : null}
    </div>
  );
}
