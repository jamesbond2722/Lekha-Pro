import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck, CheckCircle2, FolderCog } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { useShortcut } from '../../shortcuts/useShortcut';
import { getDbBridge } from '../../services/dbBridge';
import { buildUnifiedCompanyList } from '../modals/CompanyActiveCard';
import { DeleteCompanyModal, type DeleteCompanyTarget } from '../modals/DeleteCompanyModal';
import { StartCompanyList, type StartCompanyItem } from './StartCompanyList';
import { StartQuickActions } from './StartQuickActions';
import { BrandLogo } from '../common/BrandLogo';
import { TallyMigrationView } from '../utilities/TallyMigrationView';
import { useTranslation } from '../../i18n/LanguageContext';

/**
 * Unified Company Start Hub: see every company, its exact folder on disk,
 * lock status, import from other software, create, browse, or safely delete.
 */
export const WelcomeScreen: React.FC = () => {
  const { tr } = useTranslation();
  const {
    data,
    setIsCompanyModalOpen,
    isCompanyModalOpen,
    isExitConfirmOpen,
    setIsExitConfirmOpen,
    recentCompanies,
    switchCompany,
    switchCompanyError,
    clearSwitchCompanyError,
    deleteCompany
  } = useApp() as any;

  const [focusedIndex, setFocusedIndex] = useState(0); // 0: Create, 1: Import, 2: Browse
  const [openError, setOpenError] = useState<string | null>(null);
  const [openingPath, setOpeningPath] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [diskCompanies, setDiskCompanies] = useState<StartCompanyItem[]>([]);
  const [defaultDir, setDefaultDir] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DeleteCompanyTarget | null>(null);
  const [isStartupImportOpen, setIsStartupImportOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const optionalAuth = useOptionalAuth();

  const loadLocationsAndDisk = async () => {
    const db = getDbBridge();
    if (!db) return;
    try {
      const [locRes, listRes] = await Promise.all([
        db.getCompanyLocations?.() || Promise.resolve(null),
        db.listCompanies?.() || Promise.resolve(null)
      ]);
      if (locRes?.success && locRes.defaultDir) setDefaultDir(locRes.defaultDir);
      if (listRes?.success && Array.isArray(listRes.companies)) setDiskCompanies(listRes.companies);
    } catch {}
  };

  useEffect(() => {
    const action = optionalAuth?.consumePostLoginAction?.();
    if (action === 'create') {
      setIsCompanyModalOpen(true);
      return;
    }
    void loadLocationsAndDisk();
    rootRef.current?.focus();
  }, []);

  useEffect(() => {
    const onOpenImport = () => {
      setIsCompanyModalOpen(false);
      setIsStartupImportOpen(true);
    };
    window.addEventListener('lekhapro_open_startup_import', onOpenImport);
    return () => window.removeEventListener('lekhapro_open_startup_import', onOpenImport);
  }, [setIsCompanyModalOpen]);

  const allCompanies = useMemo(() => {
    const base = data?.companies?.length ? data.companies : diskCompanies;
    const recentByPath = new Map<string, boolean>(
      (recentCompanies || []).map((r: any) => [String(r.filePath || '').toLowerCase(), r.exists !== false])
    );
    return buildUnifiedCompanyList(base || [], recentCompanies || [], null).map((item) => ({
      ...item,
      exists: item.filePath ? (recentByPath.get(item.filePath.toLowerCase()) ?? true) : true
    }));
  }, [data?.companies, diskCompanies, recentCompanies]);

  const handleBrowseFile = async () => {
    setOpenError(null);
    clearSwitchCompanyError?.();
    const db = getDbBridge();
    if (db?.browseCompanyFile) {
      const res = await db.browseCompanyFile();
      if (res?.success && res.filePath) {
        await switchCompany(res.filePath);
        return;
      }
      if (res?.error) setOpenError(res.error);
      return;
    }
    setIsCompanyModalOpen(true);
  };

  const triggerAction = async (index: number) => {
    setOpenError(null);
    clearSwitchCompanyError?.();
    if (index === 0) {
      setIsCompanyModalOpen(true);
      return;
    }
    if (index === 1) {
      setIsStartupImportOpen(true);
      return;
    }
    await handleBrowseFile();
  };

  const handleChooseDefaultDir = async () => {
    const db = getDbBridge();
    const res = await db?.chooseCompanyFolder?.({ saveAsDefault: true, initialDir: defaultDir });
    if (res?.success && res.folderPath) {
      setDefaultDir(res.folderPath);
      await loadLocationsAndDisk();
    }
  };

  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isCompanyModalOpen || isExitConfirmOpen || deleteTarget || isStartupImportOpen) return;
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setIsExitConfirmOpen?.(true);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex((prev) => (prev + 1) % 3);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex((prev) => (prev + 2) % 3);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void triggerAction(focusedIndex);
    }
  };

  useShortcut({
    scope: 'welcome',
    includeGlobal: false,
    enabled: !isCompanyModalOpen && !deleteTarget && !isStartupImportOpen,
    handlers: {
      welcome_create_company: () => void triggerAction(0),
      welcome_import_company: () => void triggerAction(1),
      welcome_open_company: () => void triggerAction(2)
    }
  });

  useShortcut({
    scope: 'welcome',
    includeGlobal: false,
    enabled: isStartupImportOpen && !isCompanyModalOpen && !deleteTarget,
    handlers: {
      welcome_back: () => setIsStartupImportOpen(false)
    }
  });

  if (isStartupImportOpen) {
    return (
      <div className="min-h-screen w-full bg-app text-fg flex flex-col">
        <TallyMigrationView onCloseStartup={() => setIsStartupImportOpen(false)} />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full bg-app text-fg flex flex-col justify-between p-6 md:p-8 font-sans"
      tabIndex={0}
      ref={rootRef}
      onKeyDown={handleContainerKeyDown}
    >
      <div className="max-w-5xl mx-auto w-full space-y-5">
        <div className="text-center space-y-2.5 pt-2 flex flex-col items-center">
          <BrandLogo size="lg" />
          <div className="inline-flex items-center space-x-2 px-3.5 py-1 bg-accent-soft border border-line rounded-full text-accent text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-accent" />
            <span>{tr('100% Offline Desktop Accounting • Your Data Stays on Your PC')}</span>
          </div>
          <h1 className="text-3xl font-bold text-fg tracking-tight">{tr('Welcome to LekhaPro')}</h1>
          <p className="text-sm text-fg-secondary max-w-xl mx-auto">
            {tr('Create a business file anywhere on your computer, migrate books from your old software, or open an existing company.')}
          </p>
        </div>

        {defaultDir && (
          <div className="bg-surface border border-line rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <FolderCog className="w-4 h-4 text-accent shrink-0" />
              <span className="text-fg-muted shrink-0">{tr('Default Companies Folder:')}</span>
              <span className="font-mono text-fg font-medium truncate" title={defaultDir}>{defaultDir}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void getDbBridge()?.showCompanyInFolder?.(defaultDir)}
                className="px-2.5 py-1 rounded-lg bg-app border border-line hover:border-accent text-fg font-medium"
              >
                {tr('Open Folder')}
              </button>
              <button
                type="button"
                onClick={() => void handleChooseDefaultDir()}
                className="px-2.5 py-1 rounded-lg bg-app border border-line hover:border-accent text-accent font-medium"
              >
                {tr('Change Default…')}
              </button>
            </div>
          </div>
        )}

        <StartQuickActions focusedIndex={focusedIndex} onTrigger={(i) => void triggerAction(i)} />

        <StartCompanyList
          companies={allCompanies}
          query={searchQuery}
          onQueryChange={setSearchQuery}
          openingPath={openingPath}
          onOpen={async (comp) => {
            setOpenError(null);
            clearSwitchCompanyError?.();
            setOpeningPath(comp.filePath || comp.id);
            await switchCompany(comp.filePath || comp.id);
            setOpeningPath(null);
          }}
          onShowInFolder={(filePath) => void getDbBridge()?.showCompanyInFolder?.(filePath)}
          onRequestDelete={(comp) =>
            comp.filePath &&
            setDeleteTarget({
              name: comp.name,
              filePath: comp.filePath,
              hasPassword: comp.hasPassword,
              exists: comp.exists
            })
          }
        />

        {(openError || switchCompanyError) && (
          <div className="p-3 bg-surface border border-danger rounded-xl text-danger text-xs text-center font-medium" role="alert">
            {openError || switchCompanyError}
          </div>
        )}
      </div>

      <div className="max-w-5xl mx-auto w-full text-center text-xs text-fg-muted py-3 mt-4 border-t border-line flex flex-col md:flex-row items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-success" />
          <span>Shortcuts: C to create, I to import books, O to browse file, Esc to exit</span>
        </div>
        <div>LekhaPro Desktop v1.0.0</div>
      </div>

      <DeleteCompanyModal
        target={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async (mode, password) => {
          if (!deleteTarget) return { success: false, error: 'Nothing selected.' };
          const res = await deleteCompany(deleteTarget.filePath, mode, password);
          if (res.success) {
            setDeleteTarget(null);
            await loadLocationsAndDisk();
          }
          return res;
        }}
      />
    </div>
  );
};
