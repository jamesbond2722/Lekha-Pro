import React from 'react';
import { 
  Ledger, 
  AccountGroup, 
  StockGroup, 
  StockCategory,
  Godown,
  Unit,
  StockItem 
} from '../../types';
import { CreateLedgerForm } from './CreateLedgerForm';
import { CreateGroupForm } from './CreateGroupForm';
import { CreateStockGroupForm } from './CreateStockGroupForm';
import { CreateStockItemForm } from './CreateStockItemForm';
import { CreateCategoryForm } from './CreateCategoryForm';
import { CreateUnitForm } from './CreateUnitForm';
import { CreateGodownForm } from './CreateGodownForm';
import { X, Edit3 } from 'lucide-react';

interface AlterMasterModalProps {
  isOpen: boolean;
  ledgerToEdit?: Ledger | null;
  groupToEdit?: AccountGroup | null;
  stockGroupToEdit?: StockGroup | null;
  stockItemToEdit?: StockItem | null;
  categoryToEdit?: StockCategory | null;
  unitToEdit?: Unit | null;
  godownToEdit?: Godown | null;
  onClose: () => void;
  onSaved: () => void;
}

export const AlterMasterModal: React.FC<AlterMasterModalProps> = ({
  isOpen,
  ledgerToEdit,
  groupToEdit,
  stockGroupToEdit,
  stockItemToEdit,
  categoryToEdit,
  unitToEdit,
  godownToEdit,
  onClose,
  onSaved
}) => {
  if (!isOpen) return null;

  const title = ledgerToEdit
    ? `Alter Ledger: ${ledgerToEdit.name}`
    : stockGroupToEdit
    ? `Alter Stock Group: ${stockGroupToEdit.name}`
    : stockItemToEdit
    ? `Alter Stock Item: ${stockItemToEdit.name}`
    : categoryToEdit
    ? `Alter Category: ${categoryToEdit.name}`
    : unitToEdit
    ? `Alter Unit: ${unitToEdit.symbol}`
    : godownToEdit
    ? `Alter Godown: ${godownToEdit.name}`
    : `Alter Account Group: ${groupToEdit?.name || ''}`;

  const handleSuccess = () => {
    onSaved();
    onClose();
  };

  return (
    <div data-modal-root="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-amber-500 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col font-sans animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Edit3 className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              {title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded hover:bg-[#254F7C]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 max-h-[75vh] overflow-y-auto">
          {ledgerToEdit && (
            <CreateLedgerForm ledgerToEdit={ledgerToEdit} onSuccess={handleSuccess} onCancel={onClose} />
          )}
          {stockGroupToEdit && (
            <CreateStockGroupForm initialGroup={stockGroupToEdit} onSuccess={handleSuccess} onCancel={onClose} />
          )}
          {stockItemToEdit && (
            <CreateStockItemForm itemToEdit={stockItemToEdit} onSuccess={handleSuccess} onCancel={onClose} />
          )}
          {categoryToEdit && (
            <CreateCategoryForm initialCategory={categoryToEdit} onSuccess={handleSuccess} onCancel={onClose} />
          )}
          {unitToEdit && (
            <CreateUnitForm initialUnit={unitToEdit} onSuccess={handleSuccess} onCancel={onClose} />
          )}
          {godownToEdit && (
            <CreateGodownForm initialGodown={godownToEdit} onSuccess={handleSuccess} onCancel={onClose} />
          )}
          {groupToEdit && !ledgerToEdit && !stockGroupToEdit && !stockItemToEdit && !categoryToEdit && !unitToEdit && !godownToEdit && (
            <CreateGroupForm onSuccess={handleSuccess} onCancel={onClose} />
          )}
        </div>
      </div>
    </div>
  );
};
