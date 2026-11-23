import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Calendar, Check, X } from 'lucide-react';

export const DateModal: React.FC = () => {
  const { isDateModalOpen, setIsDateModalOpen, currentDate, setCurrentDate } = useApp();
  const [selectedDate, setSelectedDate] = useState(currentDate);

  if (!isDateModalOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentDate(selectedDate);
    setIsDateModalOpen(false);
  };

  return (
    <div data-modal-root="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-sm overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-[#F7B500]" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Change Voucher Date (F2)
            </h2>
          </div>
          <button
            onClick={() => setIsDateModalOpen(false)}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 font-mono">
              Working Date:
            </label>
            <input
              type="date"
              autoFocus
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full bg-[#0A1828] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm font-mono text-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-[#1C3E60]">
            <button
              type="button"
              onClick={() => setIsDateModalOpen(false)}
              className="px-3 py-1.5 rounded bg-slate-800 text-slate-300 text-xs font-semibold"
            >
              Cancel (Esc)
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply Date</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
