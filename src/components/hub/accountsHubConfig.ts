import {
  BarChart3, BookOpen, FileText, Scale, TrendingUp, Landmark, Building2, GitCompare, Inbox, Archive,
  Users, Percent, Wallet, Banknote, Clock, PieChart, GraduationCap
} from 'lucide-react';
import type { HubConfig } from './hubTypes';

/**
 * The Accounts Hub. Day Book is shown inside the hub. The other reports have their own keys, filters and
 * Back button, so choosing them opens each as its own tab (see HubOpenTabPane).
 */
export const ACCOUNTS_HUB_CONFIG: HubConfig = {
  id: 'accountsHub',
  view: 'accountsHub',
  title: 'Accounts Hub',
  defaultSection: 'dayBook',
  entries: [
    { id: 'dayBook', label: 'Day Book', icon: BookOpen, target: { kind: 'dayBookType' }, releaseView: 'daybook' },
    { id: 'ledgerVouchers', label: 'Ledger Vouchers', icon: FileText, target: { kind: 'openTab', view: 'ledgerStatement', title: 'Ledger Vouchers' }, releaseView: 'ledgerStatement' },
    { id: 'ledgerMonthlySummary', label: 'Ledger Monthly Summary', icon: BarChart3, target: { kind: 'openTab', view: 'ledgerMonthlySummary', title: 'Ledger Monthly Summary' }, releaseView: 'ledgerMonthlySummary' },
    { id: 'partyItemAnalysis', label: 'Party-Item Analysis', icon: TrendingUp, target: { kind: 'openTab', view: 'partyItemAnalysis', title: 'Party-Item Analysis' }, releaseView: 'partyItemAnalysis' },
    { id: 'trialBalance', label: 'Trial Balance', icon: Scale, target: { kind: 'openTab', view: 'trialBalance', title: 'Trial Balance' }, releaseView: 'trialBalance' },
    { id: 'pnl', label: 'Profit and Loss', icon: TrendingUp, target: { kind: 'openTab', view: 'pnl', title: 'Profit & Loss' }, releaseView: 'pnl' },
    { id: 'balanceSheet', label: 'Balance Sheet', icon: Landmark, target: { kind: 'openTab', view: 'balanceSheet', title: 'Balance Sheet' }, releaseView: 'balanceSheet' },
    { id: 'fixedAssets', label: 'Fixed Assets Schedule', icon: Building2, target: { kind: 'openTab', view: 'fixedAssetsSchedule', title: 'Fixed Assets Schedule' }, releaseView: 'fixedAssetsSchedule' },
    { id: 'reconciliation', label: 'Reconciliation', icon: GitCompare, target: { kind: 'openTab', view: 'reconciliationWorkbench', title: 'Reconciliation Workbench' }, releaseView: 'reconciliationWorkbench' },
    { id: 'drafts', label: 'Drafts (Proposed Entries)', icon: Inbox, target: { kind: 'openTab', view: 'proposedEntries', title: 'Proposed Entries' }, releaseView: 'proposedEntries' },
    { id: 'yearEndPack', label: 'Year-End CA Pack', icon: Archive, target: { kind: 'openTab', view: 'yearEndPack', title: 'Year-End CA Pack' }, releaseView: 'yearEndPack' },
    // Screens the old sidebar, Gateway or Go To reached that no hub covered (Phase 3C).
    { id: 'masters', label: 'Parties and Items (Masters)', icon: Users, target: { kind: 'openTab', view: 'masters', title: 'Parties & Items' }, releaseView: 'masters' },
    { id: 'ratios', label: 'Ratio Analysis and Cash Flow', icon: Percent, target: { kind: 'openTab', view: 'ratioAndCashFlow', title: 'Ratio Analysis & Cash Flow' }, releaseView: 'ratioAndCashFlow' },
    { id: 'cashBook', label: 'Cash Book', icon: Wallet, target: { kind: 'openTab', view: 'universalReport', title: 'Cash Book', metadata: { reportId: 'cash_book' } }, releaseView: 'universalReport' },
    { id: 'bankBook', label: 'Bank Book', icon: Banknote, target: { kind: 'openTab', view: 'universalReport', title: 'Bank Book', metadata: { reportId: 'bank_book' } }, releaseView: 'universalReport' },
    { id: 'receivablesAgeing', label: 'Receivables Ageing', icon: Clock, target: { kind: 'openTab', view: 'universalReport', title: 'Receivables Ageing', metadata: { reportId: 'receivables_ageing' } }, releaseView: 'universalReport' },
    { id: 'payablesAgeing', label: 'Payables Ageing', icon: Clock, target: { kind: 'openTab', view: 'universalReport', title: 'Payables Ageing', metadata: { reportId: 'payables_ageing' } }, releaseView: 'universalReport' },
    { id: 'costCentres', label: 'Cost Centre Summary', icon: PieChart, target: { kind: 'openTab', view: 'universalReport', title: 'Cost Centre Summary', metadata: { reportId: 'cost_centre_summary' } }, releaseView: 'universalReport' },
    { id: 'institution', label: 'School / Trust DCB', icon: GraduationCap, target: { kind: 'openTab', view: 'institution', title: 'School / Trust' }, releaseView: 'institution', featureKey: 'student_fees' }
  ]
};
