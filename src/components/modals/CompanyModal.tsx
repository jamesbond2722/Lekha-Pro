import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Company } from '../../types';
import { CompanyForm } from './CompanyForm';
import { NewCompanyWizard } from './NewCompanyWizard';
import { Building2, Plus, X, Edit2, FolderOpen } from 'lucide-react';
import { getLekhaDb } from '../../services/storage';
import { useShortcut } from '../../shortcuts/useShortcut';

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
        await switchCompany(res.filePath);
      }
    } catch (err) {
      console.error('Failed to browse company file:', err);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" data-modal-root="true">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col text-slate-100">
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-[#F7B500]" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Company Management & Profile
            </h2>
          </div>
          <button
            onClick={() => setIsCompanyModalOpen(false)}
            className="text-slate-400 hover:text-white p-1"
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
              onCancel={() => {
                setIsEditing(false);
              }}
            />
          ) : (
            <div className="space-y-5">
              {/* Active Company Card */}
              <div className="bg-[#0B1A2C] border-2 border-emerald-600/60 rounded-xl p-4 relative">
                <div className="flex items-center justify-between pb-2 border-b border-[#1C3E60]">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                    <span className="text-xs font-bold font-mono uppercase text-emerald-400">
                      Currently Active Company
                    </span>
                  </div>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="text-xs text-amber-300 hover:underline flex items-center space-x-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                </div>

                <div className="mt-3 space-y-1">
                  <h3 className="text-lg font-bold text-white">{activeCompany?.name}</h3>
                  {activeCompany?.tradeName && (
                    <div className="text-xs text-slate-300">Trade: {activeCompany.tradeName}</div>
                  )}
                  <div className="text-xs text-slate-400 font-mono">GSTIN: {activeCompany?.gstin}</div>
                  <div className="text-xs text-slate-400">
                    State: {activeCompany?.state} (Code: {activeCompany?.stateCode})
                  </div>
                  <div className="text-xs text-slate-400">{activeCompany?.address}</div>
                  <div className="text-xs text-slate-400 font-mono">
                    Financial Year: {activeCompany?.financialYearStart} to {activeCompany?.financialYearEnd}
                  </div>
                </div>
              </div>

              {/* Company Switcher */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase text-slate-300 font-mono">
                    All Companies ({data?.companies.length || 0})
                  </span>
                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      onClick={handleBrowseFile}
                      className="text-xs text-sky-400 hover:underline flex items-center space-x-1 font-mono font-bold"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Browse .lekha</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCreatingNew(true)}
                      className="text-xs text-[#F7B500] hover:underline flex items-center space-x-1 font-mono font-bold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Create New</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {data?.companies.map((comp) => (
                    <div
                      key={comp.id}
                      className={`p-3 rounded-lg border flex items-center justify-between transition ${
                        comp.id === activeCompany?.id
                          ? 'bg-[#142C48] border-emerald-500'
                          : 'bg-[#0B1A2C] border-[#1C3E60] hover:border-[#2C4F76]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-white">{comp.name}</div>
                        <div className="text-xs text-slate-400 font-mono">
                          {comp.gstin || 'No GSTIN'} • {comp.state || comp.fileName || 'Local File'}
                        </div>
                      </div>

                      {comp.id === activeCompany?.id ? (
                        <span className="text-xs font-mono font-bold bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded border border-emerald-800">
                          Active
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => switchCompany(comp.filePath || comp.id)}
                          className="text-xs px-3 py-1 rounded bg-[#1B3A5B] hover:bg-[#254F7C] text-slate-200 border border-[#2C4F76]"
                        >
                          Select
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
