import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Company } from '../../types';
import { CompanyForm } from './CompanyForm';
import { NewCompanyWizard } from './NewCompanyWizard';
import { Building2, Plus, X, Edit2, FolderOpen, Search, AlertCircle } from 'lucide-react';
import { getLekhaDb } from '../../services/storage';
import { useShortcut } from '../../shortcuts/useShortcut';
import { filterCompanies } from '../../shared/companyFilter';

export const CompanyModal: React.FC = () => {
  const {
    isCompanyModalOpen,
    setIsCompanyModalOpen,
    activeCompany,
    data,
    switchCompany,
    saveCompany,
    refreshData
  } = useApp();

  const [isEditing, setIsEditing] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(!activeCompany);
  const [query, setQuery] = useState('');
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

  // The company panel owns Esc while it is open (the wizard owns its own Esc).
  useShortcut({
    scope: 'dialog',
    includeGlobal: false,
    enabled: isCompanyModalOpen && !isCreatingNew,
    handlers: {
      dialog_dismiss: () => setIsCompanyModalOpen(false)
    }
  });

  const handleBrowseFile = async () => {
    try {
      const db = getLekhaDb();
      if (!db || !db.browseCompanyFile) return;
      const res = await db.browseCompanyFile();
      if (res?.success && res.filePath) {
        const opened = await switchCompany(res.filePath);
        if (!opened) {
          setSwitchError('That file could not be opened. It may not be a LekhaPro company file.');
        }
      }
    } catch (err: any) {
      setSwitchError(err?.message || 'Could not open the file chooser.');
    }
  };

  const handleOpen = async (comp: Company) => {
    if (openingId) return;
    setOpeningId(comp.id);
    setSwitchError(null);

    const opened = await switchCompany(comp.filePath || comp.id);
    if (!opened) {
      setSwitchError(
        `Could not open ${comp.name}. The file may have been moved, renamed or deleted, or another copy of LekhaPro may be using it.`
      );
      setOpeningId(null);
    }
  };

  if (!isCompanyModalOpen) return null;

  if (isCreatingNew) {
    return (
      <NewCompanyWizard
        isOpen={true}
        onClose={() => setIsCreatingNew(false)}
        onSuccess={async () => {
          await refreshData();
          setIsCreatingNew(false);
          setIsCompanyModalOpen(false);
        }}
      />
    );
  }

  const handleSaveCompany = async (companyToSave: Company) => {
    await saveCompany(companyToSave);
    setIsEditing(false);
    setIsCreatingNew(false);
  };

  const companies = data?.companies || [];
  const filteredCompanies = filterCompanies(companies, query);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" data-modal-root="true">
      <div className="bg-surface border-2 border-accent rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col text-fg">
        <div className="bg-app px-4 py-3 border-b border-line flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-accent" />
            <h2 className="text-sm font-bold text-fg uppercase tracking-wider font-mono">
              Companies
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
              {/* Active Company Card */}
              <div className="bg-app border-2 border-success rounded-xl p-4 relative">
                <div className="flex items-center justify-between pb-2 border-b border-line">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-success"></span>
                    <span className="text-xs font-bold font-mono uppercase text-success">
                      Open now
                    </span>
                  </div>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="text-xs text-accent hover:underline flex items-center space-x-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                </div>

                <div className="mt-3 space-y-1">
                  <h3 className="text-lg font-bold text-fg">{activeCompany?.name}</h3>
                  <div className="text-xs text-fg-muted font-mono">
                    GSTIN: {activeCompany?.gstin || 'Not registered'}
                  </div>
                  <div className="text-xs text-fg-muted">
                    State: {activeCompany?.state} {activeCompany?.stateCode ? `(${activeCompany.stateCode})` : ''}
                  </div>
                  <div className="text-xs text-fg-muted font-mono">
                    Year: {activeCompany?.financialYearStart} to {activeCompany?.financialYearEnd}
                  </div>
                </div>
              </div>

              {/* Company Switcher */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase text-fg-secondary font-mono">
                    All Companies ({filteredCompanies.length}) · most recent first
                  </span>
                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      onClick={handleBrowseFile}
                      className="text-xs text-accent hover:underline flex items-center space-x-1 font-mono font-bold"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Open a file</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCreatingNew(true)}
                      className="text-xs text-accent hover:underline flex items-center space-x-1 font-mono font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Create New</span>
                    </button>
                  </div>
                </div>

                <div className="relative mb-3">
                  <Search className="w-3.5 h-3.5 text-fg-muted absolute left-2.5 top-2" />
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && filteredCompanies.length > 0) {
                        e.preventDefault();
                        void handleOpen(filteredCompanies[0]);
                      }
                    }}
                    placeholder="Type a name or GSTIN, then press Enter"
                    className="w-full bg-app border border-line rounded pl-8 pr-2 py-1.5 text-xs text-fg placeholder:text-fg-muted"
                  />
                </div>

                {switchError && (
                  <div
                    role="alert"
                    className="mb-2 p-2.5 rounded border border-danger bg-app text-danger text-xs flex items-start space-x-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{switchError}</span>
                  </div>
                )}

                <div className="space-y-2">
                  {filteredCompanies.length === 0 && (
                    <div className="text-xs text-fg-muted p-3 bg-app rounded border border-line">
                      {companies.length === 0
                        ? 'No company files yet. Use "+ Create New" to make the first one.'
                        : `No company matches "${query}".`}
                    </div>
                  )}

                  {filteredCompanies.map((comp) => (
                    <div
                      key={comp.id}
                      className={`p-3 rounded-lg border flex items-center justify-between transition ${
                        comp.id === activeCompany?.id
                          ? 'bg-surface border-success'
                          : 'bg-app border-line hover:border-accent'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-fg truncate">{comp.name}</div>
                        <div className="text-xs text-fg-muted font-mono">
                          {comp.gstin || 'Not registered'} • {comp.state || comp.fileName || 'Local file'}
                        </div>
                        {comp.financialYearStart && comp.financialYearEnd && (
                          <div className="text-xs text-fg-muted font-mono">
                            {comp.financialYearStart} to {comp.financialYearEnd}
                          </div>
                        )}
                      </div>

                      {comp.id === activeCompany?.id ? (
                        <span className="text-xs font-mono font-bold text-success border border-success px-2 py-0.5 rounded shrink-0">
                          Open
                        </span>
                      ) : comp.readable === false ? (
                        <span
                          className="text-xs font-mono font-bold text-danger border border-danger px-2 py-0.5 rounded shrink-0"
                          title="This file could not be read. It may be damaged or not a LekhaPro file."
                        >
                          Cannot read
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={openingId === comp.id}
                          onClick={() => void handleOpen(comp)}
                          className="text-xs px-3 py-1 rounded bg-surface hover:bg-app text-fg border border-line disabled:opacity-60 shrink-0"
                        >
                          {openingId === comp.id ? 'Opening…' : 'Open'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
