import React from 'react';
import { ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';
import type { AppView } from '../../types';

interface Props {
  view: AppView;
  title: string;
  metadata?: Record<string, unknown>;
}

/**
 * Right-hand pane for a screen that has its own keys and Back button. The hub opens it as its own tab
 * when the section is chosen; this pane lets the user open it again or jump back to it.
 */
export const HubOpenTabPane: React.FC<Props> = ({ view, title, metadata }) => {
  const { tr } = useTranslation();
  const { openTab } = useApp();
  return (
    <div className="h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-sm font-semibold text-fg">{tr(title)}</p>
      <p className="text-xs text-fg-muted max-w-sm">{tr('This screen opens in its own tab so all its keys keep working.')}</p>
      <button
        type="button"
        onClick={() => (metadata ? openTab(view, title, metadata) : openTab(view, title))}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-accent bg-accent text-accent-fg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-accent"
      >
        <ExternalLink className="w-3.5 h-3.5" aria-hidden />
        {tr('Open')} {tr(title)}
      </button>
    </div>
  );
};
