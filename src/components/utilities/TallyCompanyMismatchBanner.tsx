import React from 'react';
import { AlertTriangle, Building2, CheckCircle2 } from 'lucide-react';
import type { TallyCompanyProfile } from '../../shared/tallyImportTypes';

interface Props {
  activeCompanyName: string;
  xmlCompanyName?: string;
  xmlProfile?: TallyCompanyProfile;
  companyAction: 'create_new' | 'update_current' | 'keep_current';
  updateProfileOnMatch: boolean;
  onChangeAction: (action: 'create_new' | 'update_current' | 'keep_current') => void;
  onToggleUpdateOnMatch: (next: boolean) => void;
}

export const TallyCompanyMismatchBanner: React.FC<Props> = ({
  activeCompanyName,
  xmlCompanyName,
  xmlProfile,
  companyAction,
  updateProfileOnMatch,
  onChangeAction,
  onToggleUpdateOnMatch
}) => {
  const cleanXmlName = (xmlCompanyName || xmlProfile?.name || '').trim();
  const cleanActive = (activeCompanyName || '').trim();
  const profileDetails = [
    xmlProfile?.gstin ? `GSTIN: ${xmlProfile.gstin}` : null,
    xmlProfile?.pan ? `PAN: ${xmlProfile.pan}` : null,
    xmlProfile?.state ? `State: ${xmlProfile.state}` : null,
    xmlProfile?.booksFrom ? `Books From: ${xmlProfile.booksFrom}` : null
  ]
    .filter(Boolean)
    .join(' • ');

  if (!cleanActive) {
    return (
      <div className="rounded-lg border border-accent/50 bg-accent-soft p-3 text-xs text-fg space-y-1">
        <div className="font-semibold flex items-center gap-1.5 text-accent">
          <Building2 className="w-4 h-4" />
          <span>New company &quot;{cleanXmlName || 'Imported Company'}&quot; will be created in your Companies folder</span>
        </div>
        {profileDetails && <p className="text-fg-secondary">{profileDetails}</p>}
      </div>
    );
  }
  if (!cleanXmlName) return null;

  const isMismatch = cleanXmlName.toLowerCase() !== cleanActive.toLowerCase();

  if (!isMismatch) {
    return (
      <div className="rounded-lg border border-success/40 bg-success/10 p-3 text-xs text-fg space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold flex items-center gap-1.5 text-success">
            <CheckCircle2 className="w-4 h-4" /> Company Verified: &quot;{cleanActive}&quot;
          </span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-fg">
            <input
              type="checkbox"
              checked={updateProfileOnMatch}
              onChange={(e) => onToggleUpdateOnMatch(e.target.checked)}
            />
            Sync address, GSTIN &amp; PAN from XML
          </label>
        </div>
        {profileDetails && <p className="text-fg-muted">{profileDetails}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-lg border-2 border-warning bg-warning/10 p-3.5 text-xs text-fg space-y-2.5">
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">
            Company Name Mismatch: XML belongs to &quot;{cleanXmlName}&quot;, currently open is &quot;{cleanActive}&quot;
          </p>
          {profileDetails && <p className="text-fg-muted mt-0.5">{profileDetails}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-1.5 pl-6">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="radio"
            name="companyAction"
            checked={companyAction === 'create_new'}
            onChange={() => onChangeAction('create_new')}
          />
          <Building2 className="w-3.5 h-3.5 text-accent shrink-0" />
          <span>
            <strong>Create a new company (&quot;{cleanXmlName}&quot;)</strong> using XML details (Recommended — keeps &quot;{cleanActive}&quot; separate)
          </span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="radio"
            name="companyAction"
            checked={companyAction === 'update_current'}
            onChange={() => onChangeAction('update_current')}
          />
          <span>
            Update &quot;{cleanActive}&quot; name, GSTIN, PAN &amp; address from XML and import here
          </span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="radio"
            name="companyAction"
            checked={companyAction === 'keep_current'}
            onChange={() => onChangeAction('keep_current')}
          />
          <span>Keep &quot;{cleanActive}&quot; unchanged and import into it anyway</span>
        </label>
      </div>
    </div>
  );
};
