// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { translateTerm } from '../src/i18n/translate';
import { applyLanguageTypography, buildFontFamilyStack } from '../src/theme/applyTheme';
import { LanguageProvider } from '../src/i18n/LanguageContext';
import { AppearanceModal } from '../src/components/modals/AppearanceModal';
import { TopBarLanguageMenu } from '../src/components/layout/TopBarLanguageMenu';
import { GatewayMenu } from '../src/components/layout/GatewayMenu';
import { DashboardGettingStarted } from '../src/components/dashboard/DashboardGettingStarted';
import { DashboardQuickActions } from '../src/components/dashboard/DashboardQuickActions';
import { FunctionStrip } from '../src/components/layout/FunctionStrip';
import { MasterTypeChooser } from '../src/components/masters/MasterTypeChooser';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Nandi Silks', entityType: 'PROPRIETORSHIP' },
    activeView: 'dashboard',
    setActiveView: vi.fn(),
    openTab: vi.fn(),
    openVoucherModal: vi.fn(),
    openMasterModal: vi.fn(),
    setIsDateModalOpen: vi.fn(),
    setIsPeriodModalOpen: vi.fn(),
    setIsCompanyModalOpen: vi.fn(),
    isVoucherModalOpen: false,
    voucherModalType: 'Sales',
    handleEscapeBack: vi.fn()
  })
}));

vi.mock('../src/hooks/useFeature', () => ({
  useFeature: () => true
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
  document.documentElement.lang = 'en';
  document.documentElement.removeAttribute('data-lang');
  document.documentElement.removeAttribute('data-font-style');
});

describe('Milestone 3: True Multi-Language Accounting & Offline Designer Fonts', () => {
  it('provides curated Kannada/Hindi/regional accounting terms and Bilingual mode without literal machine translation', () => {
    expect(translateTerm('navBalanceSheet', 'kn', 'script')).toBe('ಆಸ್ತಿ-ಹೊಣೆಗಾರಿಕೆ ಪಟ್ಟಿ');
    expect(translateTerm('navProfitAndLoss', 'kn', 'script')).toBe('ಲಾಭ-ನಷ್ಟ ಖಾತೆ');
    expect(translateTerm('navBalanceSheet', 'kn', 'bilingual')).toBe('ಆಸ್ತಿ-ಹೊಣೆಗಾರಿಕೆ ಪಟ್ಟಿ · Balance Sheet');
    expect(translateTerm('navBalanceSheet', 'hi', 'script')).toBe('तुलन पत्र (बैलेंस शीट)');
    expect(translateTerm('navBalanceSheet', 'mr', 'script')).toBe('ताळेबंद');
    expect(translateTerm('navBalanceSheet', 'ta', 'script')).toBe('இருப்புநிலைக் குறிப்பு');
    expect(translateTerm('navBalanceSheet', 'gu', 'script')).toBe('પાકું સરવૈયું');
  });

  it('builds bundled designer font stacks (Nudi Heritage & Tiro Kannada) and applies them cleanly to root CSS', () => {
    const modernKn = buildFontFamilyStack('kn', 'modern');
    expect(modernKn).toContain('"Inter Variable"');
    expect(modernKn).toContain('"Anek Kannada Variable"');

    const classicKn = buildFontFamilyStack('kn', 'classic');
    expect(classicKn).toContain('"Lekha Nudi Heritage"');
    expect(classicKn).toContain('"Tiro Kannada"');

    applyLanguageTypography('kn', 'classic');
    expect(document.documentElement.lang).toBe('kn');
    expect(document.documentElement.dataset.fontStyle).toBe('classic');
    expect(document.documentElement.style.getPropertyValue('--ui-font-family')).toContain('"Tiro Kannada"');
  });

  it('lets users switch to Kannada + Bilingual + Classic Nudi/Tiro in AppearanceModal and translates full workspace screens live', async () => {
    const setAppSetting = vi.fn().mockResolvedValue({ success: true });
    (window as any).lekhaDb = {
      getAppSettings: vi.fn().mockResolvedValue({ success: true, data: {} }),
      setAppSetting
    };

    render(
      <LanguageProvider>
        <AppearanceModal isOpen={true} onClose={vi.fn()} />
        <GatewayMenu />
        <DashboardGettingStarted onOpenView={vi.fn()} onOpenVoucher={vi.fn()} onDismiss={vi.fn()} />
        <DashboardQuickActions openVoucherModal={vi.fn()} />
        <FunctionStrip />
        <MasterTypeChooser onSelect={vi.fn()} />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Language & Fonts/i }));
    fireEvent.click(screen.getByRole('button', { name: /Kannada/i }));

    await waitFor(() => {
      // Gateway, Dashboard, Quick Actions, Function Strip, and Master Chooser all switch live
      expect(screen.getAllByText(/ಆಸ್ತಿ-ಹೊಣೆಗಾರಿಕೆ ಪಟ್ಟಿ/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/ನಿಮ್ಮ ಲೆಕ್ಕಪತ್ರ ಪ್ರಾರಂಭಿಸಿ/i)).toBeTruthy();
      expect(screen.getByText(/ತ್ವರಿತ ವ್ಯವಹಾರಗಳು/i)).toBeTruthy();
      expect(screen.getByText(/ಖಾತೆ ಗುಂಪು \(Group\)/i)).toBeTruthy();
      expect(document.documentElement.dataset.lang).toBe('kn');
      expect(document.documentElement.dataset.fontStyle).toBe('classic');
    });

    fireEvent.click(screen.getByRole('button', { name: /Bilingual/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/ಆಸ್ತಿ-ಹೊಣೆಗಾರಿಕೆ ಪಟ್ಟಿ · Balance Sheet/i).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /Classic Book Print \(Recommended\)/i }));
    await waitFor(() => {
      expect(setAppSetting).toHaveBeenCalledWith('app_language', 'kn');
      expect(setAppSetting).toHaveBeenCalledWith('language_display_mode', 'bilingual');
      expect(setAppSetting).toHaveBeenCalledWith('font_style', 'classic');
    });
  });

  it('keeps TopBarLanguageMenu focused on Language + Menus + Ledgers without font preset clutter', async () => {
    render(
      <LanguageProvider>
        <TopBarLanguageMenu onOpenFullSettings={vi.fn()} />
      </LanguageProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /English/i }));
    fireEvent.click(screen.getByRole('button', { name: /ಕನ್ನಡ \(Kannada\)/i }));

    await waitFor(() => {
      expect(document.documentElement.dataset.lang).toBe('kn');
      expect(screen.getByText('ಮೆನುಗಳು ಮತ್ತು ಲೇಬಲ್‌ಗಳು')).toBeTruthy();
      expect(screen.getByText('Account & Item Names')).toBeTruthy();
      expect(screen.getByRole('button', { name: /Pure Script/i })).toBeTruthy();
      expect(screen.getByRole('button', { name: /With English/i })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Match Language/i })).toBeTruthy();
      expect(screen.queryByText(/True Nudi \/ Print/i)).toBeNull();
      expect(screen.queryByText(/Screen Font/i)).toBeNull();
      expect(screen.queryByText(/Nudi \/ Heritage/i)).toBeNull();
      expect(screen.queryByText(/Native Crisp/i)).toBeNull();
    });
  });
});
