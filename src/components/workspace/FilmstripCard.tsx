import React from 'react';

interface FilmstripCardProps {
  title?: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
  className?: string;
}

const SPROCKET_COUNT = 12;

function SprocketRow() {
  return (
    <div
      aria-hidden="true"
      className="px-4 py-2 bg-[#1A1916] dark:bg-[#0D0C0A] flex items-center justify-between gap-2"
    >
      {Array.from({ length: SPROCKET_COUNT }).map((_, index) => (
        <span
          key={index}
          className="h-2.5 w-3.5 rounded-[3px] bg-[#F7F4EF]/85 dark:bg-[#2E2B26] shrink-0"
        />
      ))}
    </div>
  );
}

export function FilmstripCard({
  title,
  subtitle,
  badge,
  children,
  className = '',
}: FilmstripCardProps) {
  return (
    <section
      className={`rounded-2xl overflow-hidden border border-[#2E2B26]/20 dark:border-[#322F29] bg-[#FFFDF9] dark:bg-[#1C1A17] shadow-sm ${className}`}
    >
      <SprocketRow />

      <div className="p-5 sm:p-6 space-y-4">
        {(title || badge || subtitle) && (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              {title && (
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141311] dark:text-[#F5F1EA]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-sm text-[#6B665E] dark:text-[#A8A29E] leading-relaxed">
                  {subtitle}
                </p>
              )}
            </div>
            {badge && (
              <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F3EDE4] dark:bg-[#26231F] text-[#AD5D4E] dark:text-[#F09A8A] border border-[#E6DDD2] dark:border-[#3A352E] whitespace-nowrap">
                {badge}
              </span>
            )}
          </div>
        )}

        <div>{children}</div>
      </div>

      <SprocketRow />
    </section>
  );
}