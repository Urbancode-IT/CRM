import { useEffect, useState } from 'react';

const DISMISS_KEY = 'tusion.pwaInstallDismissed';

export default function PwaInstallPrompt() {
  const [deferred, setDeferred] = useState(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return undefined;
    } catch {
      /* ignore */
    }

    function onBeforeInstall(e) {
      e.preventDefault();
      setDeferred(e);
      setVisible(true);
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  if (!visible || !deferred) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-lg sm:left-auto">
      <p className="text-sm font-semibold text-slate-900">Install Tusion</p>
      <p className="mt-1 text-xs text-slate-500">
        Add the parent / staff app to your home screen for faster access.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="rounded-xl bg-brand-600 px-3 py-2 text-sm font-semibold text-white"
          onClick={async () => {
            deferred.prompt();
            await deferred.userChoice;
            setVisible(false);
            setDeferred(null);
          }}
        >
          Install
        </button>
        <button
          type="button"
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600"
          onClick={() => {
            try {
              localStorage.setItem(DISMISS_KEY, '1');
            } catch {
              /* ignore */
            }
            setVisible(false);
          }}
        >
          Not now
        </button>
      </div>
    </div>
  );
}
