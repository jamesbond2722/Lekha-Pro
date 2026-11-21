import React, { useState } from 'react';
import { UserRole } from '../../../electron/engine/auth/authEngine';
import { Shield, KeyRound, UserCheck, X } from 'lucide-react';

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
  const [selectedRole, setSelectedRole] = useState<UserRole>(currentRole);
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSwitch = (e: React.FormEvent) => {
    e.preventDefault();
    onSwitchRole(selectedRole);
    onClose();
  };

  const roles: { role: UserRole; title: string; desc: string; badge: string }[] = [
    { role: 'Owner', title: 'Company Owner / Admin', desc: 'Full access to all accounts, settings, and lock dates', badge: 'bg-amber-500 text-slate-950' },
    { role: 'Accountant', title: 'Senior Accountant', desc: 'Voucher entry, BRS, GST filing, and financial reports', badge: 'bg-emerald-500 text-slate-950' },
    { role: 'Auditor', title: 'Chartered Accountant / Auditor', desc: 'Read-only financial statements and full Audit Trail inspection', badge: 'bg-purple-500 text-white' },
    { role: 'DataEntry', title: 'Data Entry Operator', desc: 'Create vouchers and view Day Book only (no P&L or Balance Sheet)', badge: 'bg-sky-500 text-slate-950' }
  ];

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="bg-[#102A45] border border-amber-400/50 rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
        <div className="flex justify-between items-center border-b border-[#234E70] pb-3">
          <div className="flex items-center space-x-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <h3 className="text-sm font-bold text-white font-mono uppercase">
              Switch User Role & Access Profile
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSwitch} className="space-y-4">
          <div className="space-y-2">
            {roles.map((r) => (
              <label
                key={r.role}
                onClick={() => setSelectedRole(r.role)}
                className={`flex items-start p-3 rounded border cursor-pointer transition ${
                  selectedRole === r.role
                    ? 'bg-[#183E63] border-amber-400 ring-1 ring-amber-400/50'
                    : 'bg-[#0B1E32] border-[#1D4064] hover:bg-[#132E4C]'
                }`}
              >
                <input
                  type="radio"
                  name="roleSelect"
                  checked={selectedRole === r.role}
                  onChange={() => setSelectedRole(r.role)}
                  className="mt-1 mr-3 text-amber-400 focus:ring-0"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-100">{r.title}</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${r.badge}`}>
                      {r.role}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{r.desc}</div>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-[#234E70]">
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
              Switch Role to {selectedRole}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
