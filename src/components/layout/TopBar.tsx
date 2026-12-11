import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getFinancialYearCode } from '../../utils/voucherNumberHelper';
import { useAuth } from '../../context/AuthContext';
import {
  Building2,
  Search,
  Calendar,
  Shield,
  Lock,
  Users
} from 'lucide-react';
import { ToolsMenu } from './ToolsMenu';
import { TopBarLanguageMenu } from './TopBarLanguageMenu';
import { BrandLogo } from '../common/BrandLogo';
import { useTranslation } from '../../i18n/LanguageContext';

/**
 * Calm top header bar: logo, active company (F3), period/date, Go To (Alt+G),
 * language selector, Tools & Settings (Alt+T), and signed-in user menu.
 */
export const TopBar: React.FC = () => {
  const {
    activeCompany,
    setIsGoToModalOpen,
    setIsDateModalOpen,
    setIsPeriodModalOpen,
    setIsCompanyModalOpen,
    setIsAppearanceModalOpen,
    openTab,
    currentDate,
    periodFrom,
    periodTo
  } = useApp();
  const { t, tr } = useTranslation();

  const shortDate = (iso: string) => iso.split('-').reverse().join('-');

  const { user, lock, openManageUsers } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [userMenuOpen]);

  const periodChip = periodFrom && periodTo
    ? `FY ${getFinancialYearCode(currentDate)} | ${shortDate(periodFrom)} to ${shortDate(periodTo)}`
    : `FY ${getFinancialYearCode(currentDate)} | As on ${shortDate(currentDate)}`;

  return (
    <header className="print:hidden relative h-14 bg-surface border-b border-line text-fg flex items-center justify-between px-4 select-none shadow-sm z-40 shrink-0">
      {/* Left: brand, company (F3), financial year and date (F2 / Ctrl+F2) */}
      <div className="flex items-center space-x-2.5 min-w-0">
        <BrandLogo size="sm" showWordmark className="pr-1" />

        <button
          onClick={() => setIsCompanyModalOpen(true)}
          className="flex items-center space-x-2 bg-surface-subtle hover:bg-app hover:border-accent text-fg px-3 py-1.5 rounded-lg text-xs font-medium border border-line transition max-w-[320px] xl:max-w-[380px]"
          title={`${activeCompany?.name || tr('No company open')} — Company details and switch (F3)`}
        >
          <Building2 className="w-3.5 h-3.5 text-accent shrink-0" />
          <span className="truncate font-semibold">{activeCompany?.name ? activeCompany.name.replace(/[\s-]*\(\s*from\s+[^)]+\)\s*$/i, '').trim() : tr('No company open')}</span>
          <span className="text-fg-muted text-[11px] bg-surface px-1.5 py-0.5 rounded border border-line">F3</span>
        </button>

        <button
          onClick={() => (periodFrom && periodTo ? setIsPeriodModalOpen(true) : setIsDateModalOpen(true))}
          className="hidden lg:flex items-center space-x-1.5 bg-surface-subtle hover:bg-app hover:border-accent text-fg-secondary px-3 py-1.5 rounded-lg text-xs border border-line transition tabular-nums"
          title="Working date (F2) and reporting period (Ctrl+F2)"
        >
          <Calendar className="w-3.5 h-3.5 text-accent" />
          <span>{periodChip}</span>
          <span className="text-[11px] text-fg-muted ml-1 bg-surface px-1.5 py-0.5 rounded border border-line">
            {periodFrom && periodTo ? 'Ctrl+F2' : 'F2'}
          </span>
        </button>
      </div>

      {/* Centre: Go To (Alt+G) */}
      <div className="flex-1 max-w-lg mx-3 hidden md:block min-w-0">
        <button
          onClick={() => setIsGoToModalOpen(true)}
          className="w-full flex items-center justify-between gap-2 bg-app hover:bg-surface-subtle hover:border-accent border border-line px-3.5 py-1.5 rounded-lg text-fg-secondary hover:text-fg text-xs transition"
        >
          <span className="flex items-center space-x-2 min-w-0">
            <Search className="w-3.5 h-3.5 text-accent shrink-0" />
            <span className="truncate">{t('searchPrompt')}</span>
          </span>
          <kbd className="bg-surface border border-line text-fg-muted text-[11px] px-1.5 py-0.5 rounded font-medium shrink-0">
            Alt+G
          </kbd>
        </button>
      </div>

      {/* Right: Language, Tools & Settings (Alt+T), and the person signed in */}
      <div className="flex items-center space-x-2">
        <TopBarLanguageMenu
          onOpenFullSettings={() =>
            openTab
              ? openTab('configure', 'Settings', { settingsTab: 'language' })
              : setIsAppearanceModalOpen(true)
          }
        />

        <ToolsMenu />

        <div className="relative" ref={userMenuRef}>
          <button
            onClick={() => setUserMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={userMenuOpen}
            className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-surface-subtle hover:bg-app hover:border-accent border border-line transition"
            title="The person signed in to these books"
          >
            <Shield className="w-3.5 h-3.5 text-accent" />
            <span className="text-xs font-medium text-fg max-w-[140px] truncate">
              {user ? `${user.displayName}, ${user.role}` : tr('Signed out')}
            </span>
          </button>

          {userMenuOpen && (
            <div
              role="menu"
              aria-label="User menu"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  setUserMenuOpen(false);
                }
              }}
              className="absolute right-0 top-full mt-1 w-64 max-h-[calc(100vh-5.5rem)] overflow-y-auto bg-surface border border-line rounded-lg shadow-2xl z-50 py-1 text-fg"
            >
              {user ? (
                <div className="px-3 py-2 border-b border-line">
                  <div className="text-sm font-bold truncate">{user.displayName}</div>
                  <div className="text-xs text-fg-muted font-mono">
                    {user.username}, {user.role}
                    {user.isPlaceholder ? ', open access' : ''}
                  </div>
                </div>
              ) : null}

              {user?.isPlaceholder && (
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen(false);
                    openManageUsers();
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-app flex items-center space-x-2"
                >
                  <Shield className="w-3.5 h-3.5 text-accent" />
                  <span>{tr('Set Company Login & Password')}</span>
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
                  <span>{tr('Manage Company Users')}</span>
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
                  <span>{tr('Lock & Close Company')}</span>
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
