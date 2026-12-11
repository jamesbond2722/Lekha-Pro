import React from 'react';
import { FolderOpen, Lock, Unlock } from 'lucide-react';
import { getDbBridge } from '../../../services/dbBridge';
import { PasswordInput } from '../../common/PasswordInput';
import type { WizardData } from './WizardSteps';

interface Props {
  data: WizardData;
  updateData: (patch: Partial<WizardData>) => void;
}

export const WizardStepFolderAndLock: React.FC<Props> = ({ data, updateData }) => {
  const handleChooseFolder = async () => {
    const res = await getDbBridge()?.chooseCompanyFolder?.({ saveAsDefault: false, initialDir: data.saveFolder });
    if (res?.success && res.folderPath) updateData({ saveFolder: res.folderPath });
  };

  const safeSlug = data.companyName.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'New_Company';
  const sep = data.saveFolder.includes('\\') ? '\\' : '/';
  const previewPath = data.saveFolder ? `${data.saveFolder}${sep}${safeSlug}.lekha` : `${safeSlug}.lekha`;

  return (
    <>
      <div className="p-3 rounded-xl bg-app border border-line space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-fg flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5 text-accent" />
            <span>Where This Company File Will Be Saved</span>
          </span>
          <button
            type="button"
            onClick={() => void handleChooseFolder()}
            className="px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-accent text-accent font-semibold"
          >
            Change Folder…
          </button>
        </div>
        <div className="font-mono text-[11px] text-fg-secondary break-all bg-surface px-2.5 py-1.5 rounded-lg border border-line">
          {previewPath}
        </div>
      </div>

      <div className="p-3 rounded-xl bg-app border border-line space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-fg flex items-center gap-1.5">
            {data.enablePassword ? <Lock className="w-3.5 h-3.5 text-accent" /> : <Unlock className="w-3.5 h-3.5 text-fg-muted" />}
            <span>Company Password Protection</span>
          </span>
          <div className="flex bg-surface p-0.5 rounded-lg border border-line gap-1">
            <button
              type="button"
              onClick={() => updateData({ enablePassword: false, companyPassword: '', confirmPassword: '' })}
              className={`px-2.5 py-1 rounded-md font-medium ${!data.enablePassword ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-muted'}`}
            >
              Open Access
            </button>
            <button
              type="button"
              onClick={() => updateData({ enablePassword: true })}
              className={`px-2.5 py-1 rounded-md font-medium ${data.enablePassword ? 'bg-accent text-accent-fg font-semibold' : 'text-fg-muted'}`}
            >
              Company Login
            </button>
          </div>
        </div>

        {data.enablePassword ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Company Username *</label>
              <input
                type="text"
                value={data.companyUsername}
                onChange={(e) => updateData({ companyUsername: e.target.value })}
                placeholder="e.g. admin"
                className="w-full bg-surface border border-line rounded px-2.5 py-1.5 text-xs text-fg focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Hint (optional)</label>
              <input
                type="text"
                value={data.passwordHint}
                onChange={(e) => updateData({ passwordHint: e.target.value })}
                placeholder="Memory reminder"
                className="w-full bg-surface border border-line rounded px-2.5 py-1.5 text-xs text-fg"
              />
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Password (min 4 chars) *</label>
              <PasswordInput
                value={data.companyPassword}
                onChange={(e) => updateData({ companyPassword: e.target.value })}
                placeholder="Set company password"
                className="w-full bg-surface border border-line rounded px-2.5 py-1.5 text-xs text-fg focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-fg-secondary font-medium mb-1">Confirm Password *</label>
              <PasswordInput
                value={data.confirmPassword}
                onChange={(e) => updateData({ confirmPassword: e.target.value })}
                placeholder="Re-enter password"
                className="w-full bg-surface border border-line rounded px-2.5 py-1.5 text-xs text-fg focus:outline-none focus:border-accent"
              />
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-fg-muted">
            No username or password required to open this company. You can add separate login users for this company anytime.
          </p>
        )}
      </div>
    </>
  );
};
