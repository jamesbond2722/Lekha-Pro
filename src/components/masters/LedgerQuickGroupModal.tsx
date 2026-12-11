import React from 'react';
import { FolderPlus, X } from 'lucide-react';
import { CreateGroupForm } from './CreateGroupForm';
import { ModalShell } from '../common/ModalShell';

interface LedgerQuickGroupModalProps {
  defaultParentId?: string | null;
  onSuccess: (newGroupId: string) => void;
  onClose: () => void;
}

export const LedgerQuickGroupModal: React.FC<LedgerQuickGroupModalProps> = ({
  defaultParentId,
  onSuccess,
  onClose
}) => (
  <ModalShell
    isOpen={true}
    onDismiss={onClose}
    ariaLabel="Quick Account Group Creation"
    maxWidthClass="max-w-md"
    panelClassName="border-2 border-accent"
    header={
      <div className="px-4 py-2.5 flex items-center justify-between bg-app">
        <div className="flex items-center gap-2 text-xs font-bold uppercase font-mono text-fg">
          <FolderPlus className="w-4 h-4 text-accent" />
          <span>Quick Account Group Creation</span>
        </div>
        <button
          type="button"
          aria-label="Close Quick Group Creation"
          onClick={onClose}
          className="text-fg-muted hover:text-fg p-1 rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    }
  >
    <div className="p-4">
      <CreateGroupForm initialParentId={defaultParentId} onSuccess={onSuccess} onCancel={onClose} />
    </div>
  </ModalShell>
);
