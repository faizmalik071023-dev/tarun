import React from 'react';

export const OFFICIAL_LOGO_URL = '/assets/aistudio/Screenshot_2026-11-26_122330_d083c71a.png';

interface BrandLogoProps {
  logoUrl: string | null | undefined;
  businessName: string;
  variant?: 'navbar' | 'footer' | 'admin-sidebar' | 'card';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  businessName,
  variant = 'navbar',
}) => {
  const effectiveUrl = logoUrl || OFFICIAL_LOGO_URL;
  const isUploadedCanvaLogo = effectiveUrl === OFFICIAL_LOGO_URL;

  if (variant === 'card') {
    return (
      <div className="w-24 h-24 rounded-md overflow-hidden border border-slate-200 bg-[#EAE8E1] shrink-0 flex items-center justify-center">
        <img
          src={effectiveUrl}
          alt={`${businessName} official logo`}
          referrerPolicy="no-referrer"
          className={
            isUploadedCanvaLogo
              ? 'w-full h-full object-cover object-[50%_47%] scale-[1.24]'
              : 'w-full h-full object-contain p-1.5'
          }
        />
      </div>
    );
  }

  if (variant === 'footer') {
    return (
      <div className="flex items-center gap-3.5">
        <div className="w-16 h-16 rounded-md overflow-hidden border border-slate-700 bg-[#EAE8E1] shrink-0 flex items-center justify-center">
          <img
            src={effectiveUrl}
            alt={`${businessName} official logo`}
            referrerPolicy="no-referrer"
            className={
              isUploadedCanvaLogo
                ? 'w-full h-full object-cover object-[50%_47%] scale-[1.25]'
                : 'w-full h-full object-contain p-1'
            }
          />
        </div>
        <div className="min-w-0">
          <span className="block font-display font-bold text-white text-lg tracking-tight leading-tight">
            {businessName}
          </span>
          <span className="block text-[11px] uppercase tracking-[0.18em] text-slate-400 mt-1">
            Automotive Spare Parts
          </span>
        </div>
      </div>
    );
  }

  if (variant === 'admin-sidebar') {
    return (
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded overflow-hidden border border-slate-700 bg-[#EAE8E1] shrink-0 flex items-center justify-center">
          <img
            src={effectiveUrl}
            alt={`${businessName} official logo`}
            referrerPolicy="no-referrer"
            className={
              isUploadedCanvaLogo
                ? 'w-full h-full object-cover object-[50%_40%] scale-[1.52]'
                : 'w-full h-full object-contain p-0.5'
            }
          />
        </div>
        <div className="min-w-0">
          <p className="font-display font-bold text-white text-sm tracking-tight truncate">
            {businessName}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">Administrator Console</p>
        </div>
      </div>
    );
  }

  // Default: crisp navbar lockup
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="w-10 h-10 rounded overflow-hidden border border-slate-200 bg-[#EAE8E1] shrink-0 inline-flex items-center justify-center">
        <img
          src={effectiveUrl}
          alt={`${businessName} official logo`}
          referrerPolicy="no-referrer"
          className={
            isUploadedCanvaLogo
              ? 'w-full h-full object-cover object-[50%_40%] scale-[1.52]'
              : 'w-full h-full object-contain p-0.5'
          }
        />
      </span>
      <span className="font-display font-bold text-[#0B1F3A] text-lg tracking-tight whitespace-nowrap">
        {businessName}
      </span>
    </span>
  );
};
