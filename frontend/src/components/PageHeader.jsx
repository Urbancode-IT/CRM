import { useLocation } from 'react-router-dom';
import { iconForLocation } from '../constants/navigation';
import { NavIcon } from './icons';

/**
 * Title row used at the top of every page. `children` are page actions;
 * AddDialog buttons also land here through the #page-actions slot.
 */
export default function PageHeader({ title, subtitle, icon, children }) {
  const location = useLocation();
  return (
    <div className="page-header">
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="icon-tile h-12 w-12 rounded-2xl" aria-hidden>
          <NavIcon name={icon || iconForLocation(location)} className="h-[22px] w-[22px]" />
        </span>
        <div className="min-w-0">
          <h1 className="page-title">{title}</h1>
          {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
        </div>
      </div>
      <div className="page-actions">
        {children}
        <div id="page-actions" className="contents" />
      </div>
    </div>
  );
}
