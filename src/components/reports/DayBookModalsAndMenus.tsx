import React from 'react';
import { keyHint } from '../../shortcuts/shortcutHints';
import { formatPaise } from '../../utils/formatters';
import { copyText } from '../../utils/copyText';
import { appConfirm } from '../../utils/appDialog';
import { pushToast } from '../../services/notificationStore';
import { SelectionTray } from '../ui/SelectionTray';
import { RowContextMenu } from '../ui/RowContextMenu';
import { VoucherTypeSwitcherModal } from '../vouchers/VoucherTypeSwitcherModal';
import { ColumnarRegisterModal } from './ColumnarRegisterModal';
import { MultiFilterModal } from './MultiFilterModal';
import type { MultiFilterSpec } from '../../shared/reportMultiFilter';
import type { Ledger, Voucher, VoucherType } from '../../types';

interface DayBookModalsAndMenusProps {
  marking: any;
  onExportMarked: () => void;
  onPrintMarked: () => void;
  ctxMenu: { pos: { x: number; y: number }; vch: Voucher; idx: number } | null;
  onCloseCtxMenu: () => void;
  openVoucherModal: (type: VoucherType, vch?: any) => void;
  setPrintVoucher: (vch: any) => void;
  setPrintMode: (mode: any) => void;
  deleteVoucher?: (id: string) => Promise<void>;
  isVchTypeOpen: boolean;
  onCloseVchType: () => void;
  onSelectType: (vt: string) => void;
  isColumnarOpen: boolean;
  onCloseColumnar: () => void;
  visibleFiltered: Voucher[];
  ledgers: Ledger[];
  fromDate: string;
  toDate: string;
  selectedType: string;
  isMultiOpen: boolean;
  multiFilter: MultiFilterSpec;
  onApplyMultiFilter: (spec: MultiFilterSpec) => void;
  onCloseMultiFilter: () => void;
}

export const DayBookModalsAndMenus: React.FC<DayBookModalsAndMenusProps> = ({
  marking, onExportMarked, onPrintMarked,
  ctxMenu, onCloseCtxMenu, openVoucherModal, setPrintVoucher, setPrintMode, deleteVoucher,
  isVchTypeOpen, onCloseVchType, onSelectType,
  isColumnarOpen, onCloseColumnar, visibleFiltered, ledgers, fromDate, toDate, selectedType,
  isMultiOpen, multiFilter, onApplyMultiFilter, onCloseMultiFilter
}) => {
  return (
    <>
      <SelectionTray
        summary={marking.summary}
        activeSlot={marking.activeSlot}
        onChangeSlot={marking.setActiveSlot}
        onExportMarked={onExportMarked}
        onPrintMarked={onPrintMarked}
        onCopySummary={() => {
          const text = `Marked ${marking.summary.count} vouchers | Dr: ${formatPaise(marking.summary.debitPaise)} | Cr: ${formatPaise(marking.summary.creditPaise)} | Net: ${formatPaise(marking.summary.netDiffPaise)} ${marking.summary.netSide}`;
          void copyText(text);
          pushToast({ tone: 'info', title: 'Marked summary copied', detail: text });
        }}
        onClear={marking.clearMarks}
      />
      <RowContextMenu
        position={ctxMenu?.pos || null}
        onClose={onCloseCtxMenu}
        actions={ctxMenu ? [
          { id: 'open', label: 'Open Voucher (Summary)', shortcut: 'Enter', onSelect: () => openVoucherModal(ctxMenu.vch.voucherType, ctxMenu.vch) },
          { id: 'alter', label: 'Alter Voucher', shortcut: 'Ctrl+E', onSelect: () => openVoucherModal(ctxMenu.vch.voucherType, { ...ctxMenu.vch, _alterMode: true } as any) },
          { id: 'dup', label: 'Duplicate Voucher', shortcut: 'Alt+2', onSelect: () => openVoucherModal(ctxMenu.vch.voucherType, { ...ctxMenu.vch, _isDuplicate: true } as any) },
          { id: 'print', label: 'Print Invoice / Slip', shortcut: 'Alt+P', onSelect: () => { setPrintVoucher(ctxMenu.vch); setPrintMode('taxInvoice'); } },
          { id: 'mark', label: 'Mark / Unmark Row', shortcut: 'Space', onSelect: () => marking.toggleSpaceAt(ctxMenu.idx) },
          { id: 'cancel', label: 'Cancel Voucher', shortcut: 'Alt+X', danger: true, onSelect: async () => { if (await appConfirm(`Void/cancel ${ctxMenu.vch.voucherType} ${ctxMenu.vch.voucherNumber}?`, 'Cancel Voucher')) await deleteVoucher?.(ctxMenu.vch.id); } },
        ] : []}
      />
      <VoucherTypeSwitcherModal
        isOpen={isVchTypeOpen}
        onClose={onCloseVchType}
        onSelectType={(vt) => onSelectType(vt)}
        title={`Voucher Types (${keyHint('report_voucher_types')})`}
        onPassType={(vt) => openVoucherModal(vt)}
      />
      <ColumnarRegisterModal
        isOpen={isColumnarOpen}
        onClose={onCloseColumnar}
        vouchers={visibleFiltered as any}
        ledgers={ledgers as any}
        fromDate={fromDate}
        toDate={toDate}
        defaultVoucherType={selectedType}
      />
      <MultiFilterModal isOpen={isMultiOpen} spec={multiFilter} onApply={onApplyMultiFilter} onClose={onCloseMultiFilter} />
    </>
  );
};
