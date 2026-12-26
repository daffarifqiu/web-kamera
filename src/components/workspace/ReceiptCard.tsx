import React from 'react';

export type ReceiptStatusTone = 'paid' | 'pending' | 'muted';

interface ReceiptCardProps {
  title?: string;
  receiptNumber?: string;
  dateLabel?: string;
  statusLabel?: string;
  statusTone?: ReceiptStatusTone;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

const STATUS_STYLES: Record<ReceiptStatusTone, string> = {
  paid: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
  pending: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30',
  muted: 'bg-[#F3EDE4] dark:bg-[#26231F] text-[#57534E] dark:text-[#C4BDB3] border-[#DFD6C7] dark:border-[#3A352E]',
};

export function ReceiptCard({
  title,
  receiptNumber,
  dateLabel,
  statusLabel,
  statusTone = 'muted',
  children,
  footer,
  className = '',
}: ReceiptCardProps) {
  return (
    <div className={`kuma-receipt-shadow pb-3 ${className}`}>
      <article className="kuma-receipt-edge rounded-t-2xl border-x border-t border-[#E6DDD2] dark:border-[#2E2B26] px-5 sm:px-6 pt-5 pb-6 space-y-4">
        {(title || receiptNumber || dateLabel || statusLabel) && (
          <header className="flex items-start justify-between gap-3 pb-4 border-b border-dashed border-[#D6CEC2] dark:border-[#3A352E]">
            <div className="space-y-1 min-w-0">
              {title && (
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#141311] dark:text-[#F5F1EA] leading-snug">
                  {title}
                </h3>
              )}
              {(receiptNumber || dateLabel) && (
                <p className="font-mono text-xs text-[#6B665E] dark:text-[#A8A29E] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  {receiptNumber && <span>{receiptNumber}</span>}
                  {receiptNumber && dateLabel && <span aria-hidden="true">·</span>}
                  {dateLabel && <span>{dateLabel}</span>}
                </p>
              )}
            </div>

            {statusLabel && (
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap shrink-0 ${STATUS_STYLES[statusTone]}`}
              >
                {statusLabel}
              </span>
            )}
          </header>
        )}

        <div className="text-sm text-[#141311] dark:text-[#F5F1EA]">{children}</div>

        {footer && (
          <footer className="pt-4 border-t border-dashed border-[#D6CEC2] dark:border-[#3A352E]">
            {footer}
          </footer>
        )}
      </article>
    </div>
  );
}