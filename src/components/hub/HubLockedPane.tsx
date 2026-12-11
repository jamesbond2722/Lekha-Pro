import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { turnOnFeature } from './turnOnFeature';

interface Props {
  label: string;
  featureKey: string;
}

/** Shown instead of a section whose company feature is switched off. */
export const HubLockedPane: React.FC<Props> = ({ label, featureKey }) => {
  const { tr } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setError(await turnOnFeature(featureKey));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not turn on the feature.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
      <Lock className="w-8 h-8 text-fg-muted" aria-hidden />
      <p className="text-sm text-fg font-bold">{tr(label)}</p>
      <p className="text-xs text-fg-muted max-w-sm">
        {tr('Needs a company feature. Click to turn it on and open it.')}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className="px-4 py-1.5 rounded bg-accent text-accent-fg text-xs font-bold font-mono disabled:opacity-60"
      >
        {busy ? tr('Turning on…') : tr('Turn on in Features')}
      </button>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
};
