// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PluginSandboxSplitView } from '../src/components/plugin/PluginSandboxSplitView';
import { proposalService } from '../src/services/proposalService';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase P15: Plugin Split-Screen Impact Sandbox', () => {
  it('runs read-only reconciliation, previews right-pane impact without DB writes, and sends checked rows to Proposed Entries', async () => {
    const createSpy = vi.spyOn(proposalService, 'create').mockResolvedValue({
      createdCount: 1,
      skippedDuplicates: 0,
      ids: ['prop_1']
    });

    const plugin: any = {
      id: 'starter_neg_stock',
      name: 'Negative Stock Opening Fixer',
      payloadJson: JSON.stringify({
        payload: {
          columns: [
            { key: 'item_name', label: 'Stock Item', format: 'text' },
            { key: 'opening_qty_milli', label: 'Current Qty', align: 'right', format: 'qty_milli' }
          ],
          proposal: {
            type: 'stockOpeningSet',
            rowKeyColumn: 'item_id',
            itemColumn: 'item_id',
            itemNameColumn: 'item_name',
            openingQtyMilliColumn: 'new_qty_milli',
            openingValuePaiseColumn: 'new_value_paise'
          }
        }
      })
    };

    const mockRun = vi.fn().mockResolvedValue({
      rows: [
        { item_id: 'itm_1', item_name: 'CPVC Pipe 1 inch', opening_qty_milli: -5000, new_qty_milli: 0, new_value_paise: 0 }
      ]
    });

    render(<PluginSandboxSplitView plugin={plugin} defaultDate="2026-04-10" onRun={mockRun} />);

    expect(screen.getByText(/Sandbox Only — DB Untouched/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Run Reconciliation/i }));

    await waitFor(() => {
      expect(screen.getAllByText('CPVC Pipe 1 inch').length).toBeGreaterThanOrEqual(2); // left table + right preview
    });
    expect(createSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Send 1 to Proposed Entries/i }));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
  });
});
