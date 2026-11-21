import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getFinancialYearCode } from '../../utils/voucherNumberHelper';
import { LoginModal } from '../auth/LoginModal';
import { UserRole } from '../../../electron/engine/auth/authEngine';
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
  Shield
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
    handleResetDemo,
    setIsShortcutsModalOpen,
    setIsDateModalOpen,
    setIsCompanyModalOpen,
    currentDate
  } = useApp();

  const [currentUserRole, setCurrentUserRole] = useState<UserRole>('Owner');
  const [showLoginModal, setShowLoginModal] = useState(false);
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

  const isDesktopApp = typeof window !== 'undefined' && !!(window as any).electronAPI;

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
          <span className="text-xs bg-[#107C41] text-white px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">
            {isDesktopApp ? 'Windows App' : 'Offline'}
          </span>
        </div>

        {/* Company Dropdown / Badge */}
        <div className="flex items-center space-x-2">
          <button 
            onClick={() => setIsCompanyModalOpen(true)}
            className="flex items-center space-x-2 bg-[#122A46] hover:bg-[#16385F] text-slate-100 px-3 py-1.5 rounded text-xs font-semibold border border-[#2C4F76] transition shadow-sm"
            title="Click to view/switch company details"
          >
            <Building2 className="w-3.5 h-3.5 text-[#F7B500]" />
            <span className="max-w-[200px] truncate">{activeCompany?.name || 'Demo Company'}</span>
          </button>

          {/* Financial Year Badge */}
          <button 
            onClick={() => setIsDateModalOpen(true)}
            className="hidden lg:flex items-center space-x-1.5 bg-[#0F2744] hover:bg-[#16385F] text-amber-300 px-2.5 py-1.5 rounded text-xs font-mono border border-[#2C4F76] transition"
            title="Financial Year & Voucher Date (F2)"
          >
            <Calendar className="w-3.5 h-3.5 text-amber-400" />
            <span>FY {getFinancialYearCode(currentDate)} ({currentDate})</span>
            <span className="text-xs bg-[#1B3A5B] text-slate-300 px-1 rounded ml-1">F2</span>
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
        {/* Beginner Visual Mode vs Tally Classic Mode Toggle */}
        <div className="flex items-center bg-[#0F2744] p-0.5 rounded-md border border-[#2C4F76]">
          <button
            onClick={() => setIsVisualMode(true)}
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition ${
              isVisualMode
                ? 'bg-[#107C41] text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Beginner Visual Mode: Visual party chips, Debit/Credit boxes, intuitive item rows"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Visual Mode</span>
          </button>

          <button
            onClick={() => setIsVisualMode(false)}
            className={`flex items-center space-x-1.5 px-2.5 py-1 rounded text-xs font-semibold transition ${
              !isVisualMode
                ? 'bg-[#F7B500] text-slate-900 font-bold shadow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Tally Classic Mode: Keyboard fast Dr/Cr voucher table & Alt+C modal"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tally Classic</span>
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

        {/* Reset to Demo Data */}
        <button
          onClick={handleResetDemo}
          className="p-1.5 rounded bg-[#122A46] hover:bg-[#852222] text-slate-300 hover:text-red-200 border border-[#2C4F76] transition"
          title="Reset database to default demo data"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        {/* Role Badge & User Switcher */}
        <button
          onClick={() => setShowLoginModal(true)}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-[#0F2744] hover:bg-[#16385F] border border-[#2C4F76] transition"
          title="Switch User Role & Permissions (Owner/Accountant/Auditor/DataEntry)"
        >
          <Shield className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-xs font-bold text-amber-300 font-mono">{currentUserRole}</span>
        </button>

        {/* Shortcuts modal button */}
        <button
          onClick={() => setIsShortcutsModalOpen(true)}
          className="p-1.5 rounded bg-[#122A46] hover:bg-[#16385F] text-[#F7B500] border border-[#2C4F76] transition"
          title="Keyboard Shortcuts Cheatsheet (?)"
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      </div>

      <LoginModal
        isOpen={showLoginModal}
        currentRole={currentUserRole}
        onClose={() => setShowLoginModal(false)}
        onSwitchRole={(role) => setCurrentUserRole(role)}
      />
    </header>
  );
};
