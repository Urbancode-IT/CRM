import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { getApiErrorMessage } from '../utils/apiError';
import Modal from './Modal';
import { NavIcon } from './icons';

/** Labelled field for forms. Pass `wide` to span both columns. */
export function FormField({ label, hint, wide = false, children }) {
  return (
    <label className={`form-field ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

/**
 * "Add ..." button in the page header that opens its form in a dialog.
 * Pass `inline` to keep the button where the dialog is written.
 * `onSubmit` returns false when saving failed, which keeps the dialog open.
 */
export default function AddDialog({
  label,
  title,
  submitLabel = 'Save',
  onSubmit,
  error,
  inline = false,
  children,
}) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [localError, setLocalError] = useState('');
  const [slot, setSlot] = useState(null);

  useEffect(() => {
    if (!inline) setSlot(document.getElementById('page-actions'));
  }, [inline]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailed(false);
    setLocalError('');
    try {
      if ((await onSubmit(e)) === false) setFailed(true);
      else setOpen(false);
    } catch (err) {
      setLocalError(getApiErrorMessage(err, 'Could not save'));
    } finally {
      setBusy(false);
    }
  }

  const trigger = (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => {
        setFailed(false);
        setLocalError('');
        setOpen(true);
      }}
    >
      <NavIcon name="plus" className="h-4 w-4" />
      {label}
    </button>
  );
  const shownError = localError || (failed ? error : '');

  return (
    <>
      {slot ? createPortal(trigger, slot) : trigger}
      <Modal
        open={open}
        title={title || label}
        size="md"
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" form={formId} className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving…' : submitLabel}
            </button>
          </>
        }
      >
        {shownError ? <p className="alert alert-error mb-4">{shownError}</p> : null}
        <form id={formId} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          {children}
        </form>
      </Modal>
    </>
  );
}
