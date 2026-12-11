import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Company } from '../../types';
import { CompanyForm } from './CompanyForm';
import { NewCompanyWizard } from './NewCompanyWizard';
import { Building2, Plus, X, FolderOpen, Search, AlertCircle } from 'lucide-react';
import { getLekhaDb } from '../../services/storage';
import { getDbBridge } from '../../services/dbBridge';
import { filterCompanies } from '../../shared/companyFilter';
import { CompanyModalList } from './CompanyModalList';
import { CompanyActiveCard, buildUnifiedCompanyList } from './CompanyActiveCard';
import { DeleteCompanyModal, type DeleteCompanyTarget } from './DeleteCompanyModal';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

export const CompanyModal: React.FC = () => {
  const {
    isCompanyModalOpen, setIsCompanyModalOpen, activeCompany, data,
    switchCompany, switchCompanyError, clearSwitchCompanyError,
    closeCompany, recentCompanies, saveCompany, deleteCompany, setActiveView, refreshData
  } = useApp();

  const { tr } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(!activeCompany);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteCompanyTarget | null>(null);

  const unifiedCompanies = useMemo(
    () => buildUnifiedCompanyList(data?.companies || [], recentCompanies || [], activeCompany),
    [data?.companies, recentCompanies, activeCompany]
  );
  const filteredCompanies = filterCompanies(unifiedCompanies, query);

  useEffect(() => {
    if (isCompanyModalOpen) {
      setIsCreatingNew(!activeCompany);
      setQuery('');
      setSelectedIndex(0);
      setLocalError(null);
      clearSwitchCompanyError?.();
    }
  }, [isCompanyModalOpen]);

  useEffect(() => {
    setSelectedIndex((prev) => Math.max(0, Math.min(prev, Math.max(0, filteredCompanies.length - 1))));
  }, [filteredCompanies.length]);

  const handleBrowseFile = async () => {
    try {
      setLocalError(null);
      clearSwitchCompanyError?.();
      const db = getLekhaDb();
      if (!db || !db.browseCompanyFile) return;
      const res = await db.browseCompanyFile();
      if (res?.success && res.filePath) {
        await switchCompany(res.filePath);
      }
    } catch (err: any) {
      setLocalError(err?.message || 'Could not open the file chooser.');
    }
  };

  const handleOpen = async (comp: Company) => {
    if (openingId) return;
    setOpeningId(comp.id);
    setLocalError(null);
    clearSwitchCompanyError?.();
    await switchCompany(comp.filePath || comp.id);
    setOpeningId(null);
  };

  if (!isCompanyModalOpen) return null;

  if (isCreatingNew) {
    return (
      <NewCompanyWizard
        isOpen={true}
        onClose={() => setIsCreatingNew(false)}
        onSwitchToImport={() => {
          setIsCreatingNew(false);
          setIsCompanyModalOpen(false);
          if (activeCompany) {
            setActiveView('xmlMigration');
          } else {
            window.dispatchEvent(new CustomEvent('lekhapro_open_startup_import'));
          }
        }}
        onSuccess={async (_path, openImporter) => {
          setIsCreatingNew(false);
          setIsCompanyModalOpen(false);
          await refreshData();
          if (openImporter) setActiveView('xmlMigration');
        }}
      />
    );
  }

  const handleSaveCompany = async (companyToSave: Company) => {
    await saveCompany(companyToSave);
    setIsEditing(false);
    setIsCreatingNew(false);
  };

  const handleModalKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isEditing) return;
    if (e.altKey && (e.key === 'n' || e.key === 'N')) { e.preventDefault(); e.stopPropagation(); setIsCreatingNew(true); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'o' || e.key === 'O')) { e.preventDefault(); e.stopPropagation(); void handleBrowseFile(); return; }
    if (e.altKey && (e.key === 'e' || e.key === 'E') && activeCompany) { e.preventDefault(); e.stopPropagation(); setIsEditing(true); return; }
    if (e.key === 'ArrowDown' && filteredCompanies.length > 0) {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(filteredCompanies.length - 1, prev + 1));
      return;
    }
    if (e.key === 'ArrowUp' && filteredCompanies.length > 0) {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(0, prev - 1));
      return;
    }
    if (e.key === 'Enter' && filteredCompanies[selectedIndex]) {
      const target = filteredCompanies[selectedIndex];
      if (target.id === activeCompany?.id) { e.preventDefault(); setIsCompanyModalOpen(false); }
      else if (target.readable !== false) { e.preventDefault(); void handleOpen(target); }
    }
  };

  const displayedError = localError || switchCompanyError;

  return (
    <>
      <ModalShell
        isOpen={isCompanyModalOpen}
        onDismiss={() => setIsCompanyModalOpen(false)}
        ariaLabel={tr('Companies')}
        maxWidthClass="max-w-xl"
        panelClassName="border-2 border-accent"
        bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div onKeyDown={handleModalKeyDown} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="bg-app px-4 py-3 border-b border-line flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-accent" />
            <h2 className="text-sm font-bold text-fg uppercase tracking-wider font-mono">
              {tr('Companies')}
            </h2>
          </div>
          <button
            onClick={() => setIsCompanyModalOpen(false)}
            className="text-fg-muted hover:text-fg p-1"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto max-h-[75vh]">
          {isEditing ? (
            <CompanyForm
              initialCompany={activeCompany}
              isCreatingNew={false}
              onSave={handleSaveCompany}
              onCancel={() => setIsEditing(false)}
            />
          ) : (
            <div className="space-y-5">
              {activeCompany && (
                <CompanyActiveCard
                  company={activeCompany}
                  onEdit={() => setIsEditing(true)}
                  onCloseCompany={() => void closeCompany()}
                  onShowInFolder={(p) => void getDbBridge()?.showCompanyInFolder?.(p)}
                  onRequestDelete={(comp) =>
                    comp.filePath &&
                    setDeleteTarget({
                      name: comp.name,
                      filePath: comp.filePath,
                      hasPassword: comp.hasPassword,
                      isOpenNow: true
                    })
                  }
                />
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase text-fg-secondary font-mono">
                    {tr('All Companies')} ({filteredCompanies.length})
                  </span>
                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      onClick={handleBrowseFile}
                      className="text-xs text-accent hover:underline flex items-center space-x-1 font-mono font-bold"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>{tr('Open a file (Ctrl+O)')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCreatingNew(true)}
                      className="text-xs text-accent hover:underline flex items-center space-x-1 font-mono font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{tr('Create New (Alt+N)')}</span>
                    </button>
                  </div>
                </div>

                <div className="relative mb-3">
                  <Search className="w-3.5 h-3.5 text-fg-muted absolute left-2.5 top-2" />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSelectedIndex(0);
                    }}
                    placeholder={tr('Type a name or GSTIN, ↑↓ to choose, click or Enter to open')}
                    className="w-full bg-app border border-line rounded pl-8 pr-2 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                  />
                </div>

                {displayedError && (
                  <div
                    role="alert"
                    className="mb-2 p-2.5 rounded border border-danger bg-app text-danger text-xs flex items-start space-x-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{displayedError}</span>
                  </div>
                )}

                <CompanyModalList
                  companies={filteredCompanies}
                  activeCompanyId={activeCompany?.id}
                  selectedIndex={selectedIndex}
                  openingId={openingId}
                  query={query}
                  onSelectIndex={setSelectedIndex}
                  onOpen={(comp) => void handleOpen(comp)}
                  onShowInFolder={(p) => void getDbBridge()?.showCompanyInFolder?.(p)}
                  onRequestDelete={(comp) =>
                    comp.filePath &&
                    setDeleteTarget({
                      name: comp.name,
                      filePath: comp.filePath,
                      hasPassword: comp.hasPassword,
                      isOpenNow: comp.id === activeCompany?.id
                    })
                  }
                />
              </div>
            </div>
          )}
        </div>
        </div>
      </ModalShell>

      <DeleteCompanyModal
        target={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async (mode, password) => {
          if (!deleteTarget || !deleteCompany) return { success: false, error: 'No company selected.' };
          const res = await deleteCompany(deleteTarget.filePath, mode, password);
          if (res.success) setDeleteTarget(null);
          return res;
        }}
      />
    </>
  );
};
