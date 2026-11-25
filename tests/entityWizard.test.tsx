// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StepEntity } from '../src/components/modals/wizardSteps/WizardStepEntity';
import {
  groupEntitiesForWizard,
  type EntityRegistry
} from '../src/shared/entityReadiness';
import type { WizardData } from '../src/components/modals/wizardSteps/WizardSteps';

const registry: EntityRegistry = {
  PROPRIETORSHIP: {
    id: 'PROPRIETORSHIP',
    label: 'Proprietorship',
    group: 'firms',
    order: 1,
    status: 'ready',
    capitalLabel: "Owner's Capital",
    entityTemplate: 'coa/proprietorship.json'
  },
  PARTNERSHIP: {
    id: 'PARTNERSHIP',
    label: 'Partnership Firm',
    group: 'firms',
    order: 2,
    status: 'partly_ready',
    capitalLabel: "Partners' Capital",
    partnerRecords: true,
    entityTemplate: 'coa/partnership.json'
  },
  ONE_PERSON_COMPANY: {
    id: 'ONE_PERSON_COMPANY',
    label: 'One Person Company',
    group: 'companies',
    order: 8,
    status: 'coming_soon',
    capitalLabel: 'Share Capital',
    entityTemplate: null
  }
};

const data = { entityType: 'PROPRIETORSHIP' } as WizardData;

function renderStep(updateData = vi.fn()) {
  render(
    <StepEntity
      data={data}
      updateData={updateData}
      grouped={groupEntitiesForWizard(registry)}
      loading={false}
      error={null}
      onRetry={vi.fn()}
    />
  );
  return updateData;
}

afterEach(() => cleanup());

describe('Create Company wizard: organisation types', () => {
  it('shows each type under its group with a readiness label', () => {
    renderStep();

    expect(screen.getByText('Individuals and firms')).toBeDefined();
    expect(screen.getByText('Companies')).toBeDefined();
    expect(screen.getByText('Ready')).toBeDefined();
    expect(screen.getByText('Partly ready')).toBeDefined();
    expect(screen.getByText('Coming soon')).toBeDefined();
  });

  it('makes a Coming soon type visible but not clickable', async () => {
    const updateData = renderStep();
    const card = screen.getByRole('button', { name: /one person company/i });

    expect((card as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(card);
    expect(updateData).not.toHaveBeenCalled();
  });

  it('chooses a type that can be created', async () => {
    const updateData = renderStep();
    await userEvent.click(screen.getByRole('button', { name: /partnership firm/i }));

    expect(updateData).toHaveBeenCalledWith({ entityType: 'PARTNERSHIP' });
  });

  it('shows the reason when the type list cannot be read', () => {
    render(
      <StepEntity
        data={data}
        updateData={vi.fn()}
        grouped={[]}
        loading={false}
        error="The organisation-type list could not be read."
        onRetry={vi.fn()}
      />
    );

    expect(screen.getAllByText(/could not be read/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /try again/i })).toBeDefined();
  });
});
