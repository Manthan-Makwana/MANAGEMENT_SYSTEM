import { cn } from '@/utils/cn';

interface LogoProps {
  collapsed?: boolean;
  className?: string;
}

export function Logo({ collapsed = false, className }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[var(--accent)]/40 bg-[var(--accent-soft)]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <path
            d="M4.5 5.5L12 2L19.5 5.5V12.5C19.5 17.2 16.3 20.6 12 22C7.7 20.6 4.5 17.2 4.5 12.5V5.5Z"
            stroke="#e8822a"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M8.75 9.25V13.25C8.75 15.05 10.2 16.5 12 16.5C13.8 16.5 15.25 15.05 15.25 13.25V9.25"
            stroke="#e8822a"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="12" cy="9.25" r="1.35" fill="#e8822a" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            User<span className="text-[var(--accent)]">Nex</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium tracking-wider uppercase text-[var(--text-muted)]">
            IAM Platform
          </span>
        </div>
      )}
    </div>
  );
}
