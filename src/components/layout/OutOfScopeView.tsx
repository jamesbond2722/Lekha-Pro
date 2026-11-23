import React from 'react';
import { Lock } from 'lucide-react';
import { AppView } from '../../types';
import { getViewScope } from '../../config/releaseScope';

/**
 * Shown instead of a screen that is not part of this release. It never shows
 * numbers — only the fact that the screen is not available yet.
 */
export const OutOfScopeView: React.FC<{ view: AppView }> = ({ view }) => {
  const scope = getViewScope(view);

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-lg w-full bg-[#102A45] border border-[#234E70] rounded-lg p-6 text-center space-y-3">
        <div className="mx-auto w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center">
          <Lock className="w-6 h-6 text-amber-400" />
        </div>
        <h2 className="text-base font-bold text-white">
          {scope?.title || 'This screen'} is not part of this release
        </h2>
        <p className="text-sm text-slate-300">
          It is planned for <span className="text-amber-300 font-semibold">{scope?.release || 'a later release'}</span>.
          {' '}Nothing is shown here so that no figure can be mistaken for real data.
        </p>
        {scope?.reason && (
          <p className="text-xs text-slate-400 font-mono">{scope.reason}</p>
        )}
      </div>
    </div>
  );
};
