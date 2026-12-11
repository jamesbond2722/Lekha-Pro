import React from 'react';
import { FolderOpen, Landmark } from 'lucide-react';

interface Props {
  bankName: string; setBankName: (v: string) => void;
  bankAccountNumber: string; setBankAccountNumber: (v: string) => void;
  bankIfsc: string; setBankIfsc: (v: string) => void;
  upiId: string; setUpiId: (v: string) => void;
  statementFormat: 'icai' | 'tformat'; setStatementFormat: (v: 'icai' | 'tformat') => void;
  roundOffDefault: 'nearest' | 'none'; setRoundOffDefault: (v: 'nearest' | 'none') => void;
  backupDir: string;
  onChooseBackupFolder: () => void;
}

export const OnboardingBankPrefsSection: React.FC<Props> = ({
  bankName, setBankName, bankAccountNumber, setBankAccountNumber, bankIfsc, setBankIfsc,
  upiId, setUpiId, statementFormat, setStatementFormat, roundOffDefault, setRoundOffDefault,
  backupDir, onChooseBackupFolder
}) => (
  <div className="space-y-2 pt-3 border-t border-line">
    <div className="flex items-center gap-1.5 font-bold text-accent uppercase tracking-wider text-[11px]">
      <Landmark className="w-3.5 h-3.5" />
      <span>3. Invoice Bank / UPI &amp; LekhaPro Preferences</span>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">Bank Name</label>
        <input type="text" aria-label="Bank Name" value={bankName} onChange={(e) => setBankName(e.target.value)}
          placeholder="HDFC / SBI" className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg" />
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">Account No.</label>
        <input type="text" aria-label="Bank Account No" value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)}
          className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg" />
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">IFSC Code</label>
        <input type="text" aria-label="IFSC Code" value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
          className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg" />
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">UPI ID (Invoice QR)</label>
        <input type="text" aria-label="UPI ID" value={upiId} onChange={(e) => setUpiId(e.target.value)}
          placeholder="shop@okicici" className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg" />
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">Statement Format</label>
        <select aria-label="Default Financial Statement Format" value={statementFormat} onChange={(e) => setStatementFormat(e.target.value as any)}
          className="w-full bg-app border border-line rounded-lg px-2 py-1.5 text-fg">
          <option value="icai">ICAI Vertical (Recommended)</option>
          <option value="tformat">Classic View (Two-Sided)</option>
        </select>
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">Auto Round-Off</label>
        <select aria-label="Invoice Auto Round-Off" value={roundOffDefault} onChange={(e) => setRoundOffDefault(e.target.value as any)}
          className="w-full bg-app border border-line rounded-lg px-2 py-1.5 text-fg">
          <option value="nearest">Nearest ₹1 (Default)</option>
          <option value="none">None</option>
        </select>
      </div>
      <div className="flex flex-col justify-end md:col-span-2">
        <button type="button" tabIndex={-1} onClick={onChooseBackupFolder}
          className="w-full px-2.5 py-1.5 rounded-lg border border-line bg-app hover:border-accent text-fg font-medium inline-flex items-center justify-center gap-1.5">
          <FolderOpen className="w-3.5 h-3.5 text-accent" />
          <span className="truncate">{backupDir ? backupDir : 'Backup Folder'}</span>
        </button>
      </div>
    </div>
  </div>
);
