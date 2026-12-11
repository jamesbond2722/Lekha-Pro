import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { shouldShowOnboardingGate } from './useOnboarding';
import { PostImportOnboardingCard } from '../utilities/PostImportOnboardingCard';
import { ImportVerificationCard } from './ImportVerificationCard';

export const OnboardingGateModal: React.FC<{ anyModalOpen: boolean }> = ({ anyModalOpen }) => {
  const { activeCompany, pluginSettings, updatePluginSettings } = useApp();
  const [dismissedSession, setDismissedSession] = useState(false);
  const [showVerifyFirst, setShowVerifyFirst] = useState(false);

  const open = shouldShowOnboardingGate({
    hasCompany: Boolean(activeCompany),
    anyModalOpen,
    activeCompany,
    pluginSettings
  }) && !dismissedSession;

  if (!open) return null;

  if (showVerifyFirst) {
    return (
      <ImportVerificationCard
        onContinue={() => setShowVerifyFirst(false)}
        onDismiss={() => {
          setDismissedSession(true);
          void updatePluginSettings({ onboardingStatus: 'skipped' });
        }}
      />
    );
  }

  return (
    <PostImportOnboardingCard
      onComplete={() => setDismissedSession(true)}
    />
  );
};
