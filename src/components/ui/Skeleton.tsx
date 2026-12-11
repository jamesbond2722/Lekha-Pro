import React from 'react';

export interface SkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
}

/**
 * Phase 2A Shared Skeleton Loader (PL6):
 * Prevents layout jump when SQLite report queries load; respects
 * prefers-reduced-motion automatically via index.css.
 */
export const Skeleton: React.FC<SkeletonProps> = ({
  rows = 6,
  columns = 5,
  className = '',
}) => {
  return (
    <div
      role="status"
      aria-label="Loading data"
      className={`w-full border border-line rounded-lg bg-surface overflow-hidden ${className}`}
    >
      <div className="h-8 bg-surface-subtle border-b border-line px-3 flex items-center gap-4">
        {Array.from({ length: columns }).map((_, c) => (
          <div key={c} className="h-3 bg-line/60 rounded flex-1 animate-pulse" />
        ))}
      </div>
      <div className="divide-y divide-line">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="h-8 px-3 flex items-center gap-4">
            {Array.from({ length: columns }).map((__, c) => (
              <div
                key={c}
                className={`h-3 bg-surface-subtle rounded animate-pulse ${
                  c === 0 ? 'w-1/4' : 'flex-1'
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
