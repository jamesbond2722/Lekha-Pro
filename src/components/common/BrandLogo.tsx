import React from 'react';
import brandLogoUrl from '../../assets/brandLogo.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-7 h-7',
  md: 'w-9 h-9',
  lg: 'w-14 h-14'
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  showWordmark = false,
  className = ''
}) => (
  <div className={`inline-flex items-center gap-2 shrink-0 ${className}`}>
    <img
      src={brandLogoUrl}
      alt="LekhaPro"
      draggable={false}
      className={`${SIZE_MAP[size]} rounded-lg object-contain shadow-sm shrink-0 select-none`}
    />
    {showWordmark && (
      <span className="font-bold text-fg tracking-tight text-base">
        Lekha<span className="text-accent">Pro</span>
      </span>
    )}
  </div>
);
