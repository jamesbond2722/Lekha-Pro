import React, { useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { APPROVED_ABBREVIATIONS, GLOSSARY_TERMS } from '../../content/glossary';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

interface GlossaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlossaryModal: React.FC<GlossaryModalProps> = ({ isOpen, onClose }) => {
  const { tr } = useTranslation();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const filtered = GLOSSARY_TERMS.filter(
    (item) =>
      !q ||
      item.term.toLowerCase().includes(q) ||
      item.meaning.toLowerCase().includes(q) ||
      (item.shortForm && item.shortForm.toLowerCase().includes(q))
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabelledBy="glossary-title"
      maxWidthClass="max-w-2xl"
      panelClassName="rounded-lg"
      header={
        <div className="flex items-center justify-between px-5 py-3.5 bg-app">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-accent" />
            <h2 id="glossary-title" className="text-base font-semibold text-fg">
              {tr('Glossary of terms')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Glossary"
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
      <div className="px-5 py-3 border-b border-line bg-surface">
        <div className="relative">
          <Search className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Search terms...')}
            autoFocus
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-app border border-line text-sm text-fg placeholder-fg-muted focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      <div className="p-5 space-y-4">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-fg-muted uppercase">
              <th className="py-2 pr-3 font-semibold">{tr('Term')}</th>
              <th className="py-2 pr-3 font-semibold">{tr('Short form')}</th>
              <th className="py-2 font-semibold">{tr('Plain-English meaning')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((row) => (
              <tr key={row.term} className="hover:bg-app">
                <td className="py-2.5 pr-3 font-medium text-fg">{row.term}</td>
                <td className="py-2.5 pr-3 text-fg-muted">{row.shortForm || '—'}</td>
                <td className="py-2.5 text-fg-muted">{row.meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="pt-3 border-t border-line text-xs text-fg-muted">
          <span className="font-semibold text-fg">{tr('Standard abbreviations:')} </span>
          {Array.from(APPROVED_ABBREVIATIONS).join(', ')}
        </div>
      </div>
    </ModalShell>
  );
};
