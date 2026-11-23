import React from 'react';
import { UserRole } from '../../../electron/engine/auth/authEngine';
import { Shield, AlertTriangle, X } from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  currentRole: UserRole;
  onClose: () => void;
  onSwitchRole: (newRole: UserRole) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  currentRole,
  onClose,
  onSwitchRole
}) => {
  if (!isOpen) return null;

  const handleContinueAsOwner = (e: React.FormEvent) => {
    e.preventDefault();
    // No credentials are verified here: this build runs as a single local Owner session.
    onSwitchRole('Owner');
    onClose();
  };

  return (
    <div data-modal-root="true" className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="bg-[#102A45] border border-amber-400/50 rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
        <div className="flex justify-between items-center border-b border-[#234E70] pb-3">
          <div className="flex items-center space-x-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-bold text-white font-mono uppercase">
              User Access
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#0B1E32] border border-[#1D4064] rounded p-3 text-[11px] text-slate-300">
          User accounts and passwords are not configured in this build. Real login and
          role-based permissions will arrive with the security phase.
        </div>

        <div className="flex items-start space-x-2 bg-amber-950/50 border border-amber-700 rounded p-3 text-[11px] text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            This does not authenticate anyone. The app continues in a local single-user
            session and no password is checked.
          </span>
        </div>

        <div className="flex items-center justify-between bg-[#0C2238] border border-[#1D4064] rounded p-3">
          <span className="text-slate-400">Current session user:</span>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500 text-slate-950">
            {currentRole}
          </span>
        </div>

        <form onSubmit={handleContinueAsOwner} className="flex justify-end space-x-2 pt-2 border-t border-[#234E70]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded shadow transition"
          >
            Continue as Owner (no password set)
          </button>
        </form>
      </div>
    </div>
  );
};
