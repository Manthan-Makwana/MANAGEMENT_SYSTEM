import { getInitials } from '@/utils/format';
import { cn } from '@/utils/cn';

export function Avatar({
  src,
  firstName,
  lastName,
  size = 'md',
  className,
}: {
  src?: string;
  firstName?: string;
  lastName?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizes = {
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-9 w-9 text-[12px]',
    lg: 'h-12 w-12 text-[15px]',
    xl: 'h-16 w-16 text-[18px]',
  };

  if (src) {
    return (
      <img
        src={src}
        alt={`${firstName || ''} ${lastName || ''}`.trim() || 'User avatar'}
        className={cn(
          'shrink-0 rounded-full border border-[var(--border-strong)] object-cover',
          sizes[size],
          className,
        )}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border border-[var(--accent)]/30 bg-[var(--accent-soft)] font-semibold text-[var(--accent-text)] select-none',
        sizes[size],
        className,
      )}
    >
      {getInitials(firstName, lastName)}
    </div>
  );
}
