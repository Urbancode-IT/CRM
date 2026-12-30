export default function EmptyState({ title, description, actionLabel, onAction, children }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description ? <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{description}</p> : null}
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="btn btn-primary mt-4"
        >
          {actionLabel}
        </button>
      ) : null}
      {children}
    </div>
  );
}
