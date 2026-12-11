/**
 * LekhaPro: 11-Step Skippable First-Run Product Tour Registry (F1)
 * Steps automatically filter by active Company Features and entity type.
 * Rule: Strictly < 300 lines. Zero hard-coded statutory numbers or shortcuts.
 */

export interface TourStepDefinition {
  id: string;
  anchorId: string;
  placement: 'bottom' | 'right' | 'left' | 'top' | 'center';
  title: string;
  body: string;
  shortcutIds: string[];
  requiresFeature?: string;
  requiresEntityGroups?: Array<'firms' | 'companies' | 'trusts'>;
  navigateToView?: string;
}

export interface TourDefinition {
  id: string;
  version: number;
  steps: TourStepDefinition[];
}

export const FIRST_RUN_TOUR: TourDefinition = {
  id: 'lekhapro_first_run_tour',
  version: 1,
  steps: [
    {
      id: 'step_01_welcome',
      anchorId: 'tour-topbar-brand',
      placement: 'center',
      title: 'Welcome to LekhaPro',
      body: 'Take a quick 2-minute walk-through of your workspace. Press Esc or Skip tour at any step.',
      shortcutIds: ['esc_close']
    },
    {
      id: 'step_02_home_attention',
      anchorId: 'tour-home-needs-attention',
      placement: 'bottom',
      title: 'Home & Needs Attention',
      body: 'See cash & bank balances, overdue receivables, and upcoming tax tasks in one calm summary.',
      shortcutIds: [],
      navigateToView: 'dashboard'
    },
    {
      id: 'step_03_gateway_sidebar',
      anchorId: 'tour-sidebar-gateway',
      placement: 'right',
      title: 'Gateway Menu & Sidebar',
      body: 'Navigate every accounting screen with arrow keys, single-letter hotkeys, or mouse clicks.',
      shortcutIds: []
    },
    {
      id: 'step_04_create_voucher',
      anchorId: 'tour-create-voucher-btn',
      placement: 'bottom',
      title: 'Create Vouchers Fast',
      body: 'Record Sales, Purchase, Receipt, Payment, Journal, or Contra entries with automatic GST & balancing.',
      shortcutIds: ['f8_sales', 'f9_purchase', 'f7_journal']
    },
    {
      id: 'step_05_keyboard_space',
      anchorId: 'tour-main-workspace',
      placement: 'center',
      title: 'Keyboard Flow & Space Marks',
      body: 'Use Arrows to move, Enter to drill down, Space to mark rows and total them in the selection tray, and Esc to step back.',
      shortcutIds: ['f1_help', 'ctrl_slash_help']
    },
    {
      id: 'step_06_reports_export',
      anchorId: 'tour-reports-menu',
      placement: 'right',
      title: 'Registers, Reports & One Export Menu',
      body: 'Open Day Book, Trial Balance, Profit & Loss, or Balance Sheet, and export to Excel, PDF, or CSV with a folder picker.',
      shortcutIds: ['alt_f2_period']
    },
    {
      id: 'step_07_goto_search',
      anchorId: 'tour-topbar-search',
      placement: 'bottom',
      title: 'Instant Search & Go-To',
      body: 'Jump to any ledger, voucher, report, or setting from anywhere in the app.',
      shortcutIds: ['goto_search']
    },
    {
      id: 'step_08_gst_compliance',
      anchorId: 'tour-gst-hub-link',
      placement: 'right',
      title: 'GST Returns & Compliance Calendar',
      body: 'Prepare GSTR-1, reconcile GSTR-2B, check ITC eligibility, and track filing due dates.',
      shortcutIds: [],
      requiresFeature: 'gst'
    },
    {
      id: 'step_09_smart_tools',
      anchorId: 'tour-smart-tools-link',
      placement: 'right',
      title: 'Scan Bill, Voice & AI Chatbot Import',
      body: 'Scan bills offline, speak entries aloud, or paste JSON from any AI chatbot into a draft voucher.',
      shortcutIds: []
    },
    {
      id: 'step_10_data_safety',
      anchorId: 'tour-statusbar-backup-light',
      placement: 'top',
      title: 'Data Safety Light & Statutory Updates',
      body: 'Your data stays 100% offline on your PC. Check the backup light anytime and load signed statutory update packs.',
      shortcutIds: []
    },
    {
      id: 'step_11_help_center',
      anchorId: 'tour-topbar-help-btn',
      placement: 'bottom',
      title: 'Context-Aware Help Center',
      body: 'Press F1 on any screen for a plain-English guide in English, Hindi, or Kannada, or restart this tour anytime.',
      shortcutIds: ['f1_help']
    }
  ]
};

export function filterTourStepsForCompany(
  steps: TourStepDefinition[],
  opts: {
    enabledFeatures: Set<string>;
    entityGroup?: 'firms' | 'companies' | 'trusts';
  }
): TourStepDefinition[] {
  return steps.filter((step) => {
    if (step.requiresFeature && !opts.enabledFeatures.has(step.requiresFeature)) {
      return false;
    }
    if (
      step.requiresEntityGroups &&
      opts.entityGroup &&
      !step.requiresEntityGroups.includes(opts.entityGroup)
    ) {
      return false;
    }
    return true;
  });
}
