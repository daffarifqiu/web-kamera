'use client';

import React from 'react';

interface FloatingActionBarProps {
  statusText?: string;
  subText?: string;
  secondaryLabel?: string;
  onSecondaryClick?: () => void;
  secondaryDisabled?: boolean;
  primaryLabel: string;
  onPrimaryClick?: () => void;
  primaryDisabled?: boolean;
  primaryLoading?: boolean;
  primaryType?: 'button' | 'submit';
  formId?: string;
  className?: string;
}

export function FloatingActionBar({
  statusText,
  subText,
  secondaryLabel,
  onSecondaryClick,
  secondaryDisabled = false,
  primaryLabel,
  onPrimaryClick,
  primaryDisabled = false,
  primaryLoading = false,
  primaryType = 'button',
  formId,
  className = '',
}: FloatingActionBarProps) {
  return (
    <div className={`sticky bottom-4 z-30 pt-2 ${className}`}>
      <div className="rounded-2xl border border-[#DFD6C7] dark:border-[#3A352E] bg-[#FFFDF9]/95 dark:bg-[#1C1A17]/95 backdrop-blur-md shadow-[0_14px_34px_-12px_rgba(20,19,17,0.22)] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.6)] px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          {statusText && (
            <p className="text-sm font-semibold text-[#141311] dark:text-[#F5F1EA] truncate">
              {statusText}
            </p>
          )}
          {subText && (
            <p className="text-xs text-[#6B665E] dark:text-[#A8A29E] truncate">
              {subText}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
          {secondaryLabel && (
            <button
              type="button"
              onClick={onSecondaryClick}
              disabled={secondaryDisabled || primaryLoading}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl border border-[#DFD6C7] dark:border-[#3A352E] bg-transparent hover:bg-[#F3EDE4] dark:hover:bg-[#26231F] text-sm font-semibold text-[#141311] dark:text-[#F5F1EA] transition cursor-pointer disabled:opacity-50"
            >
              {secondaryLabel}
            </button>
          )}

          <button
            type={primaryType}
            form={primaryType === 'submit' ? formId : undefined}
            onClick={onPrimaryClick}
            disabled={primaryDisabled || primaryLoading}
            className="flex-1 sm:flex-initial min-h-[44px] px-6 rounded-xl bg-[#AD5D4E] hover:bg-[#964D3F] text-white text-sm font-semibold transition shadow-sm cursor-pointer disabled:opacity-50"
          >
            {primaryLoading ? 'Menyimpan...' : primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}