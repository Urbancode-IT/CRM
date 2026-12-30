import { useEffect, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import Modal from './Modal';

let show = null;

/** Ask before an action. Resolves to true when the person confirms. */
export function confirmAction(options) {
  return new Promise((resolve) => {
    if (show) show({ ...options, kind: 'confirm', resolve });
    else resolve(false);
  });
}

/** Ask for one amount. Resolves to a positive number, or null when cancelled. */
export function askAmount(options) {
  return new Promise((resolve) => {
    if (show) show({ ...options, kind: 'amount', resolve });
    else resolve(null);
  });
}

/** Mounted once, near the app root. */
export default function ActionDialogs() {
  const [request, setRequest] = useState(null);
  const [amount, setAmount] = useState('');

  useEffect(() => {
    show = (next) => {
      setAmount('');
      setRequest((previous) => {
        previous?.resolve(previous.kind === 'confirm' ? false : null);
        return next;
      });
    };
    return () => {
      show = null;
    };
  }, []);

  function finish(value) {
    request?.resolve(value);
    setRequest(null);
  }

  if (request?.kind === 'amount') {
    return (
      <Modal
        open
        title={request.title}
        onClose={() => finish(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => finish(null)}>
              Cancel
            </button>
            <button type="submit" form="ask-amount" className="btn btn-primary">
              {request.confirmLabel || 'Save'}
            </button>
          </>
        }
      >
        <form
          id="ask-amount"
          onSubmit={(e) => {
            e.preventDefault();
            finish(Number(amount));
          }}
        >
          <label className="block">
            <span className="field-label">{request.label}</span>
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input w-full"
            />
          </label>
        </form>
      </Modal>
    );
  }

  return (
    <ConfirmDialog
      open={request?.kind === 'confirm'}
      title={request?.title}
      message={request?.message}
      confirmLabel={request?.confirmLabel}
      danger={request?.danger !== false}
      onClose={() => finish(false)}
      onConfirm={() => finish(true)}
    />
  );
}
