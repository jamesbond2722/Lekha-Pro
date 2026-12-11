import React, { useMemo, useState } from 'react';
import { BookOpen, HelpCircle, Keyboard, LifeBuoy, Search, Sparkles, X } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { GLOSSARY_TERMS } from '../../content/glossary';
import {
  HELP_TOPICS,
  resolveHelpTopicForScreen,
  searchHelpTopics,
  resolveDynamicHelpText,
  type HelpTopicCategory
} from '../../content/help/helpTopicsRegistry';

interface HelpCenterViewProps {
  activeScreenId: string;
  statutoryDataVersion?: string;
  appVersion?: string;
  onClose?: () => void;
  onStartTour?: () => void;
  onOpenShortcutsModal?: () => void;
  onCreateSupportFile?: () => void;
}

export const HelpCenterView: React.FC<HelpCenterViewProps> = ({
  activeScreenId,
  statutoryDataVersion = '2026.04.1',
  appVersion = '1.0.0',
  onClose,
  onStartTour,
  onOpenShortcutsModal,
  onCreateSupportFile
}) => {
  const { language, tr } = useTranslation();
  const initialTopic = useMemo(() => resolveHelpTopicForScreen(activeScreenId), [activeScreenId]);
  const [selectedTopicId, setSelectedTopicId] = useState<string>(initialTopic.id);
  const [activeTab, setActiveTab] = useState<'topics' | 'glossary' | 'about'>('topics');
  const [categoryFilter, setCategoryFilter] = useState<HelpTopicCategory | 'all'>('all');
  const [query, setQuery] = useState('');

  const langKey = language === 'hi' || language === 'kn' ? language : 'en';

  const visibleTopics = useMemo(() => {
    const searched = searchHelpTopics(query, langKey);
    if (categoryFilter === 'all') return searched;
    return searched.filter((t) => t.category === categoryFilter);
  }, [query, langKey, categoryFilter]);

  const currentTopic =
    HELP_TOPICS.find((t) => t.id === selectedTopicId) || visibleTopics[0] || initialTopic;
  const localized = currentTopic[langKey] || currentTopic.en;

  return (
    <div className="h-full min-h-0 bg-app text-fg flex flex-col text-xs">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-surface border-b border-line">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-lg bg-accent-soft text-accent">
            <HelpCircle className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base font-bold text-fg">{tr('LekhaPro Help Center')} (F1)</h1>
            <p className="text-fg-muted">
              {tr('Offline plain-English guides, step-by-step instructions, glossary, and diagnostics')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onStartTour && (
            <button
              type="button"
              onClick={onStartTour}
              className="px-3 py-1.5 rounded-lg bg-accent-soft text-accent font-semibold flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{tr('Take the Tour')}</span>
            </button>
          )}
          {onOpenShortcutsModal && (
            <button
              type="button"
              onClick={onOpenShortcutsModal}
              className="px-3 py-1.5 rounded-lg bg-surface-subtle border border-line text-fg flex items-center gap-1"
            >
              <Keyboard className="w-3.5 h-3.5 text-accent" />
              <span>{tr('Shortcuts')} (Ctrl+/)</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('Close Help Center')}
              className="p-1.5 rounded hover:bg-surface-subtle text-fg-muted"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation & Search */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-surface-subtle border-b border-line">
        <div className="flex items-center gap-1 bg-app p-1 rounded-lg border border-line">
          <button
            type="button"
            onClick={() => setActiveTab('topics')}
            className={`px-3 py-1 rounded font-medium ${activeTab === 'topics' ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-secondary'}`}
          >
            {tr('Guides & How-To')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('glossary')}
            className={`px-3 py-1 rounded font-medium flex items-center gap-1 ${activeTab === 'glossary' ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-secondary'}`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{tr('Glossary')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('about')}
            className={`px-3 py-1 rounded font-medium flex items-center gap-1 ${activeTab === 'about' ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-secondary'}`}
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>{tr('About & Support')}</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr('Search help topics...')}
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-app border border-line text-fg placeholder-fg-muted focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Body */}
      {activeTab === 'topics' && (
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 overflow-hidden">
          <div className="border-r border-line bg-surface overflow-y-auto p-3 space-y-2">
            <div className="flex flex-wrap gap-1 pb-2 border-b border-line">
              {(['all', 'this_screen', 'how_do_i', 'fix_problem'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2 py-1 rounded text-[11px] font-medium ${
                    categoryFilter === cat ? 'bg-accent text-accent-fg' : 'bg-app text-fg-muted'
                  }`}
                >
                  {cat === 'all' ? tr('All') : cat === 'this_screen' ? tr('Screens') : cat === 'how_do_i' ? tr('How Do I?') : tr('Fix a Problem')}
                </button>
              ))}
            </div>

            {visibleTopics.map((topic) => {
              const tLoc = topic[langKey] || topic.en;
              const isSelected = topic.id === currentTopic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelectedTopicId(topic.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition ${
                    isSelected
                      ? 'bg-accent-soft border-accent text-fg font-semibold'
                      : 'bg-app border-line text-fg-secondary hover:text-fg'
                  }`}
                >
                  <div>{tLoc.title}</div>
                  <div className="text-[11px] text-fg-muted line-clamp-1 mt-0.5">{tLoc.summary}</div>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-2 overflow-y-auto p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-fg">{localized.title}</h2>
              <p className="text-fg-secondary mt-1">{resolveDynamicHelpText(localized.summary)}</p>
            </div>

            <div className="bg-surface border border-line rounded-xl p-4 space-y-2.5">
              <h3 className="font-bold text-fg uppercase tracking-wider text-[11px]">
                {tr('Step-by-step instructions')}
              </h3>
              <ol className="list-decimal pl-5 space-y-2 text-fg-secondary">
                {localized.steps.map((s, idx) => (
                  <li key={idx} className="leading-relaxed">{s}</li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'glossary' && (
        <div className="flex-1 overflow-y-auto p-5">
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle text-fg-muted border-b border-line">
                <tr>
                  <th className="p-2.5">{tr('Term')}</th>
                  <th className="p-2.5">{tr('Short form')}</th>
                  <th className="p-2.5">{tr('Plain-English meaning')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {GLOSSARY_TERMS.map((g) => (
                  <tr key={g.term}>
                    <td className="p-2.5 font-semibold text-fg">{g.term}</td>
                    <td className="p-2.5 text-accent font-mono">{g.shortForm || '—'}</td>
                    <td className="p-2.5 text-fg-secondary">{g.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'about' && (
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="bg-surface border border-line rounded-xl p-4 space-y-2">
            <h2 className="text-sm font-bold text-fg">{tr('Application & Statutory Versions')}</h2>
            <p className="text-fg-secondary">{tr('LekhaPro Version')}: <strong>{appVersion}</strong></p>
            <p className="text-fg-secondary">{tr('Statutory Data Version')}: <strong>{statutoryDataVersion}</strong></p>
            <p className="text-fg-muted">{tr('100% Offline Windows Desktop Accounting Software — zero automatic network calls.')}</p>
            {onCreateSupportFile && (
              <button
                type="button"
                onClick={onCreateSupportFile}
                className="mt-2 px-4 py-2 rounded-lg bg-accent text-accent-fg font-semibold"
              >
                {tr('Create Support File (No Accounting Data)')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
