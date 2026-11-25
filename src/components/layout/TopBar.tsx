import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getFinancialYearCode } from '../../utils/voucherNumberHelper';
import { useAuth } from '../../context/AuthContext';
import { 
  Building2, 
  Search, 
  Eye, 
  Keyboard, 
  Download, 
  Upload, 
  RotateCcw, 
  HelpCircle, 
  Calendar,
  Layers,
  Shield,
  Lock,
  Users
} from 'lucide-react';

export const TopBar: React.FC = () => {
  const { 
    activeCompany, 
    data, 
    switchCompany, 
    setIsGoToModalOpen, 
    isVisualMode, 
    setIsVisualMode, 
    handleBackup, 
    handleRestore, 
    setIsShortcutsModalOpen,
    setIsDateModalOpen,
    setIsPeriodModalOpen,
    setIsCompanyModalOpen,
    currentDate,
    periodFrom,
    periodTo
  } = useApp();

  const shortDate = (iso: string) => iso.split('-').reverse().join('-');

  const { user, lock, startSetup, openManageUsers } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onRestoreClick = () => {
    fileInputRef.current?.click();
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleRestore(file);
      e.target.value = '';
    }
  };

  const handleMinimize = () => {
    (window as any).electronAPI?.minimize();
  };

  const handleMaximize = () => {
    (window as any).electronAPI?.maximize();
  };

  const handleClose = () => {
    (window as any).electronAPI?.close();
  };

  return (
    <header className="h-14 bg-[#1B3A5B] border-b border-[#2C4F76] text-white flex items-center justify-between px-4 select-none shadow-md z-20 shrink-0">
      {/* Hidden file input for 1-Click Restore */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={onFileChange} 
        accept=".json" 
        className="hidden" 
      />

      {/* Left: Brand & Company Selector */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-2 bg-[#0F2744] px-2.5 py-1 rounded border border-[#2C4F76]">
          <span className="font-extrabold text-[#F7B500] tracking-wider text-base font-mono">LEKHA<span className="text-white">PRO</span></span>
        </div>

        {/* Company Dropdown / Badge */}
        <div className="flex items-center space-x-2">
          <button 
            onClick={() => setIsCompanyModalOpen(true)}
            className="flex items-center space-x-2 bg-[#122A46] hover:bg-[#16385F] text-slate-100 px-3 py-1.5 rounded text-xs font-semibold border border-[#2C4F76] transition shadow-sm"
            title="Click to view/switch company details"
          >
            <Building2 className="w-3.5 h-3.5 text-[#F7B500]" />
            <span className="max-w-[200px] truncate">{activeCompany?.name || 'No Company'}</span>
          </button>

          {/* Financial Year Badge */}
          <button 
            onClick={() => (periodFrom && periodTo ? setIsPeriodModalOpen(true) : setIsDateModalOpen(true))}
            className="hidden lg:flex items-center space-x-1.5 bg-[#0F2744] hover:bg-[#16385F] text-amber-300 px-2.5 py-1.5 rounded text-xs font-mono border border-[#2C4F76] transition"
            title="Working date (F2) and reporting period (Ctrl+F2)"
          >
            <Calendar className="w-3.5 h-3.5 text-amber-400" />
            <span>
              FY {getFinancialYearCode(currentDate)}
              {periodFrom && periodTo
                ? ` | ${shortDate(periodFrom)} to ${shortDate(periodTo)}`
                : ` | As on ${shortDate(currentDate)}`}
            </span>
            <span className="text-xs bg-[#1B3A5B] text-slate-300 px-1 rounded ml-1">
              {periodFrom && periodTo ? 'Ctrl+F2' : 'F2'}
            </span>
          </button>
        </div>
      </div>

      {/* Center: Centered "Go To (Alt+G)" Global Search Bar */}
      <div className="flex-1 max-w-md mx-4">
        <button
          onClick={() => setIsGoToModalOpen(true)}
          className="w-full flex items-center justify-between bg-[#0F2744] hover:bg-[#153457] border border-[#2C4F76] px-3.5 py-1.5 rounded-lg text-slate-300 hover:text-white text-xs transition group shadow-inner"
        >
          <div className="flex items-center space-x-2">
            <Search className="w-3.5 h-3.5 text-[#F7B500] group-hover:scale-110 transition-transform" />
            <span className="text-slate-300">Go To (Search Ledgers, Vouchers, Reports...)</span>
          </div>
          <kbd className="bg-[#1B3A5B] border border-[#3A6088] text-[#F7B500] text-xs font-mono px-2 py-0.5 rounded font-bold shadow-sm">
            Alt + G
          </kbd>
        </button>
      </div>

      {/* Right Controls: Mode Switch, Backup/Restore, Help */}
      <div className="flex items-center space-x-2">
        {/* Guided Mode and Classic Mode toggle (Ctrl+H) */}
        <div className="flex items-center bg-[#0F2744] p-0.5 rounded-md border border-[#2C4F76]">
          <button
            onClick={() => setIsVisualMode(true)}
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition ${
              isVisualMode
                ? 'bg-[#107C41] text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Guided Mode: choose the party and amount from clear choices"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Guided Mode</span>
          </button>

          <button
            onClick={() => setIsVisualMode(false)}
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition ${
              !isVisualMode
                ? 'bg-[#F7B500] text-slate-900 font-bold shadow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Classic Mode: keyboard Dr and Cr voucher table with Alt+C"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Classic Mode</span>
          </button>
        </div>

        {/* 1-Click Backup */}
        <button
          onClick={handleBackup}
          className="flex items-center space-x-1 bg-[#122A46] hover:bg-[#16385F] text-slate-200 hover:text-white px-2.5 py-1.5 rounded text-xs font-medium border border-[#2C4F76] transition shadow-sm"
          title="1-Click Backup: Download complete offline database as JSON"
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden md:inline">Backup</span>
        </button>

        {/* 1-Click Restore */}
        <button
          onClick={onRestoreClick}
          className="flex items-center space-x-1 bg-[#122A46] hover:bg-[#16385F] text-slate-200 hover:text-white px-2.5 py-1.5 rounded text-xs font-medium border border-[#2C4F76] transition shadow-sm"
          title="1-Click Restore: Upload and restore database JSON file"
        >
          <Upload className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden md:inline">Restore</span>
        </button>

        {/* Signed-in person and the lock / users actions */}
        <div className="relative">
          <button
            onClick={() => setUserMenuOpen((open) => !open)}
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-[#0F2744] hover:bg-[#16385F] border border-[#2C4F76] transition"
            title="The person signed in to these books"
          >
            <Shield className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-bold text-amber-300 font-mono max-w-[140px] truncate">
              {user ? `${user.displayName} · ${user.role}` : 'Signed out'}
            </span>
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-64 bg-surface border border-line rounded-lg shadow-2xl z-30 py-1 text-fg">
              {user ? (
                <div className="px-3 py-2 border-b border-line">
                  <div className="text-sm font-bold truncate">{user.displayName}</div>
                  <div className="text-xs text-fg-muted font-mono">
                    {user.username} · {user.role}
                    {user.isPlaceholder ? ' · no password set' : ''}
                  </div>
                </div>
              ) : null}

              {user?.isPlaceholder && (
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    startSetup();
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-app flex items-center space-x-2"
                >
                  <Shield className="w-3.5 h-3.5 text-accent" />
                  <span>Set a password…</span>
                </button>
              )}

              {user?.role === 'Owner' && !user.isPlaceholder && (
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    openManageUsers();
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-app flex items-center space-x-2"
                >
                  <Users className="w-3.5 h-3.5 text-accent" />
                  <span>Manage users</span>
                </button>
              )}

              {!user?.isPlaceholder && (
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    lock();
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-app flex items-center space-x-2"
                >
                  <Lock className="w-3.5 h-3.5 text-accent" />
                  <span>Lock screen (Ctrl+L)</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Shortcuts modal button */}
        <button
          onClick={() => setIsShortcutsModalOpen(true)}
          className="p-1.5 rounded bg-[#122A46] hover:bg-[#16385F] text-[#F7B500] border border-[#2C4F76] transition"
          title="Keyboard Shortcuts Cheatsheet (?)"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      </div>

    </header>
  );
};
