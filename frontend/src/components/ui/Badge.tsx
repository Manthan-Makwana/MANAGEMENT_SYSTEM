import type { AccountStatus } from '@/types';
import { cn } from '@/utils/cn';

const STATUS_STYLES: Record<
  AccountStatus,
  { container: string; dot: string; label: string }
> = {
  Active: {
    container: 'bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/25',
    dot: 'bg-[var(--success)]',
    label: 'Active',
  },
  Pending: {
    container: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/25',
    dot: 'bg-[var(--warning)]',
    label: 'Pending',
  },
  Suspended: {
    container: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/25',
    dot: 'bg-[var(--danger)]',
    label: 'Suspended',
  },
  Locked: {
    container: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/25',
    dot: 'bg-[var(--danger)]',
    label: 'Locked',
  },
  Inactive: {
    container: 'bg-[var(--neutral-soft)] text-[var(--text-secondary)] border-[var(--border-strong)]',
    dot: 'bg-[var(--text-muted)]',
    label: 'Inactive',
  },
  Deleted: {
    container: 'bg-[var(--neutral-soft)] text-[var(--text-muted)] border-[var(--border-strong)]',
    dot: 'bg-[var(--text-muted)]',
    label: 'Deleted',
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: AccountStatus;
  className?: string;
}) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.Inactive;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        style.container,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', style.dot)} aria-hidden="true" />
      {style.label}
    </span>
  );
}

export function RoleBadge({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const isSuperAdmin = name.toLowerCase() === 'super admin';
  const isAdmin = name.toLowerCase() === 'admin';

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
        isSuperAdmin || isAdmin
          ? 'border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent-text)]'
          : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
        className,
      )}
    >
      {name}
    </span>
  );
}
