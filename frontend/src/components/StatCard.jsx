import { BADGE_CLASS } from './StatusBadge';
import { NavIcon } from './icons';

// Status colour is always paired with a text label, so meaning never rides on colour alone.
const STATUS = {
  good: { tone: 'good', text: 'On track' },
  warning: { tone: 'warning', text: 'Needs attention' },
  critical: { tone: 'critical', text: 'Action needed' },
};

export default function StatCard({ label, value, sublabel, status = 'neutral', icon }) {
  const badge = STATUS[status];
  return (
    <div className="card flex min-w-0 flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm font-semibold text-slate-600">{label}</div>
        {icon ? (
          <span className="icon-tile h-8 w-8 rounded-lg sm:h-10 sm:w-10 sm:rounded-xl" aria-hidden>
            <NavIcon name={icon} />
          </span>
        ) : null}
      </div>
      <div className="mt-2 break-words text-2xl font-bold sm:text-[1.75rem] sm:leading-9 tracking-tight text-slate-900">
        {value ?? '—'}
      </div>
      {sublabel || badge ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500">
          {badge ? <span className={BADGE_CLASS[badge.tone]}>{badge.text}</span> : null}
          {sublabel}
        </div>
      ) : null}
    </div>
  );
}
