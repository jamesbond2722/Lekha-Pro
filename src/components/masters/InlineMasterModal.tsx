import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { CreateLedgerForm } from './CreateLedgerForm';
import { CreateStockItemForm } from './CreateStockItemForm';
import { CreateGroupForm } from './CreateGroupForm';
import { CreateStockGroupForm } from './CreateStockGroupForm';
import { X, Book, Box, FolderPlus, Layers } from 'lucide-react';

interface InlineMasterModalProps {
  onSuccess?: (createdId: string, createdName: string, type: 'ledger' | 'stockItem' | 'group' | 'stockGroup') => void;
}

export const InlineMasterModal: React.FC<InlineMasterModalProps> = ({ onSuccess }) => {
  const { isMasterModalOpen, closeMasterModal, masterModalType } = useApp();
  const [activeTab, setActiveTab] = useState<'ledger' | 'stockItem' | 'group' | 'stockGroup'>(
    masterModalType || 'ledger'
  );

  useEffect(() => {
    if (isMasterModalOpen && masterModalType) {
      setActiveTab(masterModalType);
    }
  }, [isMasterModalOpen, masterModalType]);

  if (!isMasterModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="font-mono text-xs bg-[#F7B500] text-slate-950 px-1.5 py-0.5 rounded font-extrabold">
              Alt + C
            </span>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Quick Master Creation
            </h2>
          </div>

          <div className="flex items-center space-x-1">
            <div className="flex bg-[#0F2236] p-0.5 rounded border border-[#2C4F76] mr-2">
              <button
                type="button"
                onClick={() => setActiveTab('ledger')}
                className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center space-x-1 ${
                  activeTab === 'ledger' ? 'bg-[#F7B500] text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Book className="w-3 h-3" />
                <span>Ledger</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('group')}
                className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center space-x-1 ${
                  activeTab === 'group' ? 'bg-[#F7B500] text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <FolderPlus className="w-3 h-3" />
                <span>Group</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stockGroup')}
                className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center space-x-1 ${
                  activeTab === 'stockGroup' ? 'bg-[#F7B500] text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>Stock Group</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stockItem')}
                className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center space-x-1 ${
                  activeTab === 'stockItem' ? 'bg-[#F7B500] text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Box className="w-3 h-3" />
                <span>Stock Item</span>
              </button>
            </div>

            <button
              onClick={closeMasterModal}
              className="text-slate-400 hover:text-white p-1 rounded hover:bg-[#254F7C]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Form */}
        <div className="p-5 max-h-[75vh] overflow-y-auto">
          {activeTab === 'ledger' ? (
            <CreateLedgerForm 
              onSuccess={onSuccess as any} 
              onCancel={closeMasterModal} 
            />
          ) : activeTab === 'group' ? (
            <CreateGroupForm
              onSuccess={onSuccess as any}
              onCancel={closeMasterModal}
            />
          ) : activeTab === 'stockGroup' ? (
            <CreateStockGroupForm
              onSuccess={onSuccess as any}
              onCancel={closeMasterModal}
            />
          ) : (
            <CreateStockItemForm 
              onSuccess={onSuccess as any} 
              onCancel={closeMasterModal} 
            />
          )}
        </div>
      </div>
    </div>
  );
};
