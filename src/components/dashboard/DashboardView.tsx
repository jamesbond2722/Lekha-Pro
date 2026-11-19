import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DashboardHero } from './DashboardHero';
import { DashboardJourney } from './DashboardJourney';
import { DashboardActions } from './DashboardActions';
import { DashboardFigures } from './DashboardFigures';
import { DashboardTrustCards } from './DashboardTrustCards';
import { DashboardRecentActivity } from './DashboardRecentActivity';

export const DashboardView: React.FC = () => {
  const { 
    activeCompany, 
    vouchers, 
    stockItems, 
    ledgers,
    openVoucherModal, 
    openMasterModal, 
    setActiveView,
    setIsShortcutsModalOpen 
  } = useApp();

  // Simple Mode: By default, NO figures are shown!
  const [showFigures, setShowFigures] = useState(false);

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 bg-[#0A192F] text-slate-100 select-none">
      {/* 1. Welcoming Hero Banner */}
      <DashboardHero
        activeCompany={activeCompany}
        showFigures={showFigures}
        setShowFigures={setShowFigures}
        onOpenShortcuts={() => setIsShortcutsModalOpen(true)}
      />

      {/* 2. Interactive Business Journey Flow */}
      <DashboardJourney
        stockItems={stockItems}
        openVoucherModal={openVoucherModal}
        setActiveView={setActiveView}
      />

      {/* 3. Primary Action Cards */}
      <DashboardActions
        openVoucherModal={openVoucherModal}
        openMasterModal={openMasterModal}
      />

      {/* Optional: Figures Panel */}
      {showFigures && (
        <DashboardFigures
          ledgers={ledgers}
          stockItems={stockItems}
          vouchers={vouchers}
          onHide={() => setShowFigures(false)}
        />
      )}

      {/* 4. Health & Peace-of-Mind Cards */}
      <DashboardTrustCards />

      {/* 5. Recent Activity Feed */}
      <DashboardRecentActivity
        vouchers={vouchers}
        setActiveView={setActiveView}
      />
    </div>
  );
};
