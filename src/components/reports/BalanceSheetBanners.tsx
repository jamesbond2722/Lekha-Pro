import React from 'react';
import { AlertCircle } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';

interface Props {
  engineError: string | null;
  isBsBalanced: boolean;
  differencePaise: number;
  unmappedCount: number;
  onOpenUnmapped: () => void;
}

export const BalanceSheetBanners: React.FC<Props> = ({
  engineError,
  isBsBalanced,
  differencePaise,
  unmappedCount,
  onOpenUnmapped
}) => {
  const { tr } = useTranslation();

  return (
    <>
      {engineError && (
        <div role="alert" className="p-2.5 rounded-lg border border-danger bg-surface text-danger text-xs font-semibold">
          {engineError}
        </div>
      )}

      {(unmappedCount > 0 || !isBsBalanced) && (
        <div className="p-2.5 rounded-lg border bg-app border-danger text-danger flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-danger shrink-0" />
            <span>
              {!isBsBalanced
                ? `✗ ${tr('Balance Sheet Unbalanced')}: ${formatPaise(differencePaise)}`
                : `⚠ ${tr('Unmapped Accounts')}: ${unmappedCount}`}
            </span>
          </div>
          {unmappedCount > 0 && (
            <button
              type="button"
              onClick={onOpenUnmapped}
              className="text-xs underline cursor-pointer font-bold hover:opacity-80"
            >
              {tr('View Unmapped List')}
            </button>
          )}
        </div>
      )}
    </>
  );
};
