import { useEffect, useId, useState } from 'react';
import Modal from './Modal';
import { getApiErrorMessage } from '../utils/apiError';

/**
 * Edit form in a dialog. `fields`: [{ key, label, required, type, options, min }].
 * `onSave(values)` may throw; its message is shown and the dialog stays open.
 */
export default function EditDialog({ open, title, fields, initial, note, onSave, onClose }) {
  const formId = useId();
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setValues(Object.fromEntries(fields.map((f) => [f.key, initial?.[f.key] ?? ''])));
    setError('');
    // Reset only when the dialog opens for a record, not on parent re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave(values);
    } catch (err) {
      setError(getApiErrorMessage(err, err?.response ? 'Could not save' : err?.message || 'Could not save'));
    } finally {
      setBusy(false);
    }
  }

  const close = () => {
    if (!busy) onClose();
  };

  return (
    <Modal
      open={open}
      title={title}
      size="md"
      onClose={close}
      footer={
        <>
          <button type="button" disabled={busy} onClick={close} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" form={formId} disabled={busy} className="btn btn-primary">
            {busy ? 'Saving...' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        {error ? (
          <p role="alert" className="alert alert-error sm:col-span-2">
            {error}
          </p>
        ) : null}
        {fields.map((f) => {
          const props = {
            required: f.required,
            value: values[f.key] ?? '',
            onChange: (e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value })),
            className: 'input mt-1 w-full font-normal',
          };
          return (
            <label key={f.key} className={`field-label ${f.wide ? 'sm:col-span-2' : ''}`}>
              {f.label}
              {f.required ? ' *' : ''}
              {f.options ? (
                <select {...props}>
                  {f.options.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : (
                <input type={f.type || 'text'} min={f.min} step={f.step} {...props} />
              )}
            </label>
          );
        })}
        {note ? <p className="text-xs text-slate-500 sm:col-span-2">{note}</p> : null}
      </form>
    </Modal>
  );
}
