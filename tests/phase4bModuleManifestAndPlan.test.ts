import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  validateModuleManifest,
  isModuleApplicableToCompany,
  type ModuleManifest,
} from '../src/shared/moduleManifest';
import { CoreModuleRegistry } from '../electron/engine/modules/moduleRegistry';

const SAMPLE_FIXED_ASSETS_MANIFEST: ModuleManifest = {
  manifestVersion: '1.0',
  id: 'fixed_assets',
  name: 'Fixed Assets & Depreciation Schedule',
  version: '1.0.0',
  category: 'accounting',
  description: 'Read-only fixed asset schedule with Books and Income-Tax depreciation.',
  minAppVersion: '1.0.0',
  requiredFeatures: ['fixed_assets'],
  excludedEntityTypes: ['PRESUMPTIVE_44AD'],
  menuItems: [
    {
      id: 'fa_home',
      section: 'Reports',
      labelKey: 'navFixedAssets',
      defaultLabel: 'Fixed Assets & Depreciation',
      routeView: 'fixedAssetsSchedule',
    },
  ],
  reports: [
    {
      reportId: 'fixed_assets_register',
      titleKey: 'repFixedAssetsBooks',
      defaultTitle: 'Fixed Asset Schedule (Books)',
    },
  ],
  dashboardCards: [
    {
      cardId: 'fa_net_block',
      titleKey: 'cardFixedAssets',
      defaultTitle: 'Fixed Assets Net Block',
      queryName: 'fixedAssets:summary',
      targetView: 'fixedAssetsSchedule',
    },
  ],
  settingsPanels: [],
  shortcutIds: [],
  permissions: {
    readBooks: true,
    postVoucherViaEngine: true,
    readStatutoryMaster: true,
  },
};

describe('Phase 4B: Master Plan & Modular Add-On Core (ModuleManifest)', () => {
  it('validates ModuleManifest structure and enforces entity/feature applicability', () => {
    expect(validateModuleManifest(SAMPLE_FIXED_ASSETS_MANIFEST).ok).toBe(true);

    expect(
      isModuleApplicableToCompany(SAMPLE_FIXED_ASSETS_MANIFEST, {
        entityType: 'PVT_LTD',
        enabledFeatures: ['gst', 'fixed_assets'],
      }),
    ).toBe(true);

    expect(
      isModuleApplicableToCompany(SAMPLE_FIXED_ASSETS_MANIFEST, {
        entityType: 'PRESUMPTIVE_44AD',
        enabledFeatures: ['fixed_assets'],
      }),
    ).toBe(false);
  });

  it('enforces read-only boundaries and auto-disables a module after 3 consecutive errors', () => {
    const registry = new CoreModuleRegistry();
    registry.register(SAMPLE_FIXED_ASSETS_MANIFEST, true);

    expect(() => registry.assertCanPostVoucher('fixed_assets')).not.toThrow();

    registry.recordRuntimeOutcome('fixed_assets', false, 'SQL error 1');
    registry.recordRuntimeOutcome('fixed_assets', false, 'SQL error 2');
    expect(registry.get('fixed_assets')?.enabled).toBe(true);

    const third = registry.recordRuntimeOutcome('fixed_assets', false, 'SQL error 3');
    expect(third?.enabled).toBe(false);
    expect(third?.disabledReason).toContain('3 consecutive errors');
    expect(() => registry.assertCanPostVoucher('fixed_assets')).toThrow(/not active/);
  });

  it('includes complete Master Plan document with Owner Questions and Section 2.1 rules', () => {
    const planText = fs.readFileSync(path.resolve('docs/01_Master_Plan_for_Coding_Agent.md'), 'utf8');
    expect(planText).toContain('Working Rules for the Coding Agent');
    expect(planText).toContain('Questions for the Owner');
    expect(planText).toContain('Master Ripple Matrix');
  });
});
