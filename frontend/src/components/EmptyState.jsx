import { useLocation } from 'react-router-dom';
import { iconForLocation } from '../constants/navigation';
import { NavIcon } from './icons';

export default function EmptyState({ title, description, actionLabel, onAction, icon, children }) {
  const location = useLocation();
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <span className="icon-tile h-14 w-14 rounded-2xl" aria-hidden>
        <NavIcon name={icon || iconForLocation(location)} className="h-6 w-6" />
      </span>
      <p className="mt-4 text-base font-bold text-slate-900">{title}</p>
      {description ? <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p> : null}
      {actionLabel && onAction ? (
        <button type="button" onClick={onAction} className="btn btn-primary mt-5 justify-self-auto">
          {actionLabel}
        </button>
      ) : null}
      {children}
    </div>
  );
}
