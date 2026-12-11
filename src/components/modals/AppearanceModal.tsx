import React, { useState } from 'react';
import { Palette, X, Languages } from 'lucide-react';
import { LanguageFontPanel } from './LanguageFontPanel';
import { AppearanceThemePanel } from './AppearanceThemePanel';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

interface AppearanceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AppearanceModal: React.FC<AppearanceModalProps> = ({ isOpen, onClose }) => {
  const { tr } = useTranslation();
  const [activeTab, setActiveTab] = useState<'theme' | 'language'>('theme');

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabelledBy="appearance-title"
      maxWidthClass="max-w-2xl"
      panelClassName="rounded-lg"
      header={
        <div className="flex items-center justify-between px-5 py-3.5 bg-app">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-accent" />
            <h2 id="appearance-title" className="text-base font-semibold text-fg">
              {tr('Appearance, Language & Fonts')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Appearance window"
            className="p-1.5 rounded text-fg-muted hover:text-fg hover:bg-surface transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      }
      footer={
        <div className="px-5 py-3 bg-app flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-accent text-accent-fg text-sm font-semibold hover:opacity-90 transition"
          >
            {tr('Done (Esc)')}
          </button>
        </div>
      }
    >
      <div className="px-5 pt-3 border-b border-line bg-app flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('theme')}
          className={`px-3 py-1.5 rounded-t-lg text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
            activeTab === 'theme'
              ? 'border-accent text-accent bg-surface'
              : 'border-transparent text-fg-secondary hover:text-fg'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>{tr('Theme & Text Size')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('language')}
          className={`px-3 py-1.5 rounded-t-lg text-xs font-semibold flex items-center gap-1.5 border-b-2 transition ${
            activeTab === 'language'
              ? 'border-accent text-accent bg-surface'
              : 'border-transparent text-fg-secondary hover:text-fg'
          }`}
        >
          <Languages className="w-3.5 h-3.5" />
          <span>{tr('Language & Fonts (ಕನ್ನಡ / हिन्दी)')}</span>
        </button>
      </div>

      <div className="p-5 space-y-6">
        {activeTab === 'language' ? <LanguageFontPanel /> : <AppearanceThemePanel />}
      </div>
    </ModalShell>
  );
};
