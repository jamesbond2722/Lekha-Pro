// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { loadFeatureDefinitions } from '../electron/engine/featureFlags';
import { loadIndustryManifests } from '../electron/engine/industryEngine';
import { buildFunctionStrip } from '../src/components/layout/functionStripItems';
import { buildToolsMenu, flatMenuItems } from '../src/components/layout/toolsMenuItems';
import { buildGoToOptions } from '../src/components/modals/goToOptions';
import { ConfigureView } from '../src/components/features/ConfigureView';
import { BackupRestoreView } from '../src/components/utilities/BackupRestoreView';
import { backupService } from '../src/services/backupService';
import * as appDialog from '../src/utils/appDialog';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import { isViewEnabled } from '../src/config/releaseScope';

const mockUpdatePluginSettings = vi.fn().mockResolvedValue(undefined);
const mockSetIsVisualMode = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Shohib Enterprises' },
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS },
    updatePluginSettings: mockUpdatePluginSettings,
    isVisualMode: true,
    setIsVisualMode: mockSetIsVisualMode,
    setActiveView: vi.fn(),
    refreshData: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('Phase 2: F11 paths, Industry packs, F12 Configure & Backup location', () => {
  it('loads feature definitions and industry manifests via default getAssetPath without explicit templatesDir', () => {
    const defs = loadFeatureDefinitions();
    expect(defs.length).toBeGreaterThan(5);
    expect(defs.some((d) => d.key === 'gst')).toBe(true);
    expect(defs.some((d) => d.key === 'inventory')).toBe(true);

    const manifests = loadIndustryManifests();
    expect(Object.keys(manifests).length).toBeGreaterThanOrEqual(10);
    expect(manifests.proprietor_generic).toBeDefined();
    expect(manifests.trader_wholesale).toBeDefined();
  });

  it('wires F12 Configure in releaseScope, bottom strip, Tools menu, and Alt+G Go To', () => {
    expect(isViewEnabled('configure')).toBe(true);

    const openConfigure = vi.fn();
    const strip = buildFunctionStrip(
      { activeView: 'configure', isVoucherOpen: false, voucherType: 'Sales' },
      {
        openDate: vi.fn(),
        openPeriod: vi.fn(),
        openCompany: vi.fn(),
        openVoucher: vi.fn(),
        openFeatures: vi.fn(),
        openConfigure,
        goHome: vi.fn()
      }
    );
    const f12 = strip.find((s) => s.keyLabel === 'F12');
    expect(f12?.active).toBe(true);
    f12?.onClick();
    expect(openConfigure).toHaveBeenCalledTimes(1);

    const tools = flatMenuItems(buildToolsMenu({ configure: () => {}, company_features: () => {} }, { isOwner: true }));
    expect(tools.map((t) => t.id)).toContain('configure');

    const goto = buildGoToOptions({
      setActiveView: vi.fn(),
      openVoucherModal: vi.fn(),
      closeModal: vi.fn(),
      ledgers: [],
      stockItems: []
    });
    expect(goto.baseOptions.some((o) => o.id === 'util_configure')).toBe(true);
  });

  it('renders ConfigureView controls and updates F12 settings', async () => {
    render(<ConfigureView />);
    expect(screen.getByText('Configure (F12)')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '58mm' }));
    expect(mockUpdatePluginSettings).toHaveBeenCalledWith({ thermalPaperWidth: '58mm' });

    fireEvent.click(screen.getByRole('button', { name: 'By / To' }));
    expect(mockUpdatePluginSettings).toHaveBeenCalledWith({ drCrLabelMode: 'ByTo' });

    fireEvent.click(screen.getByRole('switch', { name: /Smart Auto-Suggested Narration/i }));
    expect(mockUpdatePluginSettings).toHaveBeenCalledWith({ autoNarration: false });
  });

  it('lets the user choose a custom backup folder and browse to restore a file', async () => {
    vi.spyOn(backupService, 'getDefaultDir').mockResolvedValue('C:\\Users\\Shohib\\Documents\\LekhaPro\\backups');
    const listSpy = vi.spyOn(backupService, 'listBackups').mockResolvedValue([]);
    vi.spyOn(backupService, 'chooseFolder').mockResolvedValue('D:\\MyTallyBackups');
    vi.spyOn(backupService, 'chooseRestoreFile').mockResolvedValue('E:\\USB\\backup_2026.lekhabak');
    const restoreSpy = vi.spyOn(backupService, 'restoreBackup').mockResolvedValue({
      restoredFrom: 'E:\\USB\\backup_2026.lekhabak',
      targetPath: 'active',
      safetyCopyPath: 'C:\\safe.bak',
      integrityOk: true
    } as any);
    vi.spyOn(appDialog, 'appConfirm').mockResolvedValue(true);

    render(<BackupRestoreView />);
    await waitFor(() => {
      expect(screen.getByText('C:\\Users\\Shohib\\Documents\\LekhaPro\\backups')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Choose Folder/i }));
    await waitFor(() => {
      expect(screen.getByText('D:\\MyTallyBackups')).toBeTruthy();
    });
    expect(listSpy).toHaveBeenCalledWith('D:\\MyTallyBackups');

    fireEvent.click(screen.getByRole('button', { name: /Restore from File/i }));
    await waitFor(() => {
      expect(restoreSpy).toHaveBeenCalledWith({
        backupFilePath: 'E:\\USB\\backup_2026.lekhabak',
        targetCompanyFilePath: 'active'
      });
    });
  });
});
