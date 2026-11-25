import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getFinancialYearCode } from '../../utils/voucherNumberHelper';
import { useAuth } from '../../context/AuthContext';
import {
  Building2,
  Search,
  Eye,
  Keyboard,
  Calendar,
  Shield,
  Lock,
  Users
} from 'lucide-react';
import { ToolsMenu } from './ToolsMenu';

/**
 * Seven things only (Design D2.1): logo, company, financial year, Go To, mode,
 * Tools and the person signed in. Backup, restore and help now live in Tools.
 */
export const TopBar: React.FC = () => {
  const {
    activeCompany,
    setIsGoToModalOpen,
    isVisualMode,
    setIsVisualMode,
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

  const periodChip = periodFrom && periodTo
    ? `FY ${getFinancialYearCode(currentDate)} | ${shortDate(periodFrom)} to ${shortDate(periodTo)}`
    : `FY ${getFinancialYearCode(currentDate)} | As on ${shortDate(currentDate)}`;

  return (
    <header className="h-14 bg-surface border-b border-line text-fg flex items-center justify-between px-3 select-none shadow-md z-20 shrink-0">
      {/* Left: logo, company (F3), financial year and date (F2 / Ctrl+F2) */}
      <div className="flex items-center space-x-2 min-w-0">
        <div className="flex items-center bg-app px-2.5 py-1 rounded border border-line">
          <span className="font-extrabold text-accent tracking-wider text-base font-mono">
            LEKHA<span className="text-fg">PRO</span>
          </span>
        </div>

        <button
          onClick={() => setIsCompanyModalOpen(true)}
          className="flex items-center space-x-2 bg-app hover:border-accent text-fg px-2.5 py-1.5 rounded text-xs font-semibold border border-line transition max-w-[240px]"
          title="Company details and switch (F3)"
        >
          <Building2 className="w-3.5 h-3.5 text-accent shrink-0" />
          <span className="truncate">{activeCompany?.name || 'No company open'}</span>
          <span className="text-fg-muted text-xs">F3</span>
        </button>

        <button
          onClick={() => (periodFrom && periodTo ? setIsPeriodModalOpen(true) : setIsDateModalOpen(true))}
          className="hidden lg:flex items-center space-x-1.5 bg-app hover:border-accent text-fg-secondary px-2.5 py-1.5 rounded text-xs font-mono border border-line transition"
          title="Working date (F2) and reporting period (Ctrl+F2)"
        >
          <Calendar className="w-3.5 h-3.5 text-accent" />
          <span>{periodChip}</span>
          <span className="text-xs text-fg-muted ml-1">{periodFrom && periodTo ? 'Ctrl+F2' : 'F2'}</span>
        </button>
      </div>

      {/* Centre: Go To (Alt+G) */}
      <div className="flex-1 max-w-md mx-3 hidden md:block">
        <button
          onClick={() => setIsGoToModalOpen(true)}
          className="w-full flex items-center justify-between bg-app hover:border-accent border border-line px-3 py-1.5 rounded-lg text-fg-secondary hover:text-fg text-xs transition"
        >
          <span className="flex items-center space-x-2">
            <Search className="w-3.5 h-3.5 text-accent" />
            <span>Go to a voucher, ledger or report</span>
          </span>
          <kbd className="bg-surface border border-line text-accent text-xs font-mono px-2 py-0.5 rounded font-bold">
            Alt+G
          </kbd>
        </button>
      </div>

      {/* Right: mode, Tools, shortcuts (?), the person signed in */}
      <div className="flex items-center space-x-2">
        <div className="flex items-center bg-app p-0.5 rounded-md border border-line">
          <button
            onClick={() => setIsVisualMode(true)}
            className={`flex items-center space-x-1.5 px-2 py-1 rounded text-xs font-semibold transition ${
              isVisualMode ? 'bg-accent text-accent-fg shadow' : 'text-fg-muted hover:text-fg'
            }`}
            title="Guided mode: choose the party and amount from clear choices (Ctrl+H)"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Guided</span>
          </button>
          <button
            onClick={() => setIsVisualMode(false)}
            className={`flex items-center space-x-1.5 px-2 py-1 rounded text-xs font-semibold transition ${
              !isVisualMode ? 'bg-accent text-accent-fg shadow' : 'text-fg-muted hover:text-fg'
            }`}
            title="Classic mode: keyboard Dr and Cr voucher table (Ctrl+H)"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Classic</span>
          </button>
        </div>

        <ToolsMenu />

        <button
          type="button"
          onClick={() => setIsShortcutsModalOpen(true)}
          className="p-1.5 rounded bg-app hover:border-accent text-accent border border-line transition"
          title="Keyboard shortcuts (F1 or ?)"
        >
          <span className="text-xs font-bold">?</span>
        </button>

        <div className="relative">
          <button
            onClick={() => setUserMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={userMenuOpen}
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded bg-app hover:border-accent border border-line transition"
            title="The person signed in to these books"
          >
            <Shield className="w-3.5 h-3.5 text-accent" />
            <span className="text-xs font-bold text-fg font-mono max-w-[140px] truncate">
              {user ? `${user.displayName}, ${user.role}` : 'Signed out'}
            </span>
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-64 bg-surface border border-line rounded-lg shadow-2xl z-30 py-1 text-fg">
              {user ? (
                <div className="px-3 py-2 border-b border-line">
                  <div className="text-sm font-bold truncate">{user.displayName}</div>
                  <div className="text-xs text-fg-muted font-mono">
                    {user.username}, {user.role}
                    {user.isPlaceholder ? ', no password set' : ''}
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
                  <span>Set a password</span>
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
                  <span>Lock screen</span>
                  <span className="ml-auto text-fg-muted text-xs">Ctrl+L</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
