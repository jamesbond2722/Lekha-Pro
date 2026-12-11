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
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

interface AlterMasterModalProps {
  isOpen: boolean;
  ledgerToEdit?: Ledger | null;
  groupToEdit?: AccountGroup | null;
  stockGroupToEdit?: StockGroup | null;
  stockItemToEdit?: StockItem | null;
  categoryToEdit?: StockCategory | null;
  unitToEdit?: Unit | null;
  godownToEdit?: Godown | null;
  newGroupParentId?: string | null;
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
  newGroupParentId,
  onClose,
  onSaved
}) => {
  const { tr } = useTranslation();

  const title = ledgerToEdit
    ? `${tr('Alter Ledger')}: ${ledgerToEdit.name}`
    : stockGroupToEdit
    ? `${tr('Alter Stock Group')}: ${stockGroupToEdit.name}`
    : stockItemToEdit
    ? `${tr('Alter Stock Item')}: ${stockItemToEdit.name}`
    : categoryToEdit
    ? `${tr('Alter Category')}: ${categoryToEdit.name}`
    : unitToEdit
    ? `${tr('Alter Unit')}: ${unitToEdit.symbol}`
    : godownToEdit
    ? `${tr('Alter Godown')}: ${godownToEdit.name}`
    : groupToEdit
    ? `${tr('Alter Account Group')}: ${groupToEdit.name}`
    : tr('Create Account Group');

  const handleSuccess = () => {
    onSaved();
    onClose();
  };

  const isWideGroup =
    (groupToEdit || newGroupParentId !== undefined) &&
    !ledgerToEdit &&
    !stockGroupToEdit &&
    !stockItemToEdit &&
    !categoryToEdit &&
    !unitToEdit &&
    !godownToEdit;

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      enterAsTab
      ariaLabel={title}
      maxWidthClass={isWideGroup ? 'max-w-4xl' : 'max-w-xl'}
      panelClassName="border-2 border-accent font-sans"
      header={
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Edit3 className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold text-fg uppercase tracking-wider font-mono">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-muted hover:text-fg p-1 rounded hover:bg-surface"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      }
    >
      {/* Form Body */}
      <div className="p-5">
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
          {(groupToEdit || newGroupParentId !== undefined) &&
            !ledgerToEdit &&
            !stockGroupToEdit &&
            !stockItemToEdit &&
            !categoryToEdit &&
            !unitToEdit &&
            !godownToEdit && (
              <CreateGroupForm
                groupToEdit={groupToEdit}
                initialParentId={newGroupParentId}
                onSuccess={handleSuccess}
                onCancel={onClose}
              />
            )}
        </div>
    </ModalShell>
  );
};
