import React from 'react';
import { AlertTriangle, Inbox, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from './Button';
import { cn } from '@/utils/cn';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-[8px] bg-[var(--bg-elevated)]',
        className,
      )}
    />
  );
}

export function TableSkeleton({ rows = 5, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2.5 p-4">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className="h-8 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-card)] px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 max-w-md text-[13px] text-[var(--text-secondary)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-[12px] border border-[var(--danger)]/30 bg-[var(--bg-card)] px-6 py-10 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 max-w-lg text-[13px] text-[var(--text-secondary)]">{message}</p>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-4"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRetry}
        >
          Retry
        </Button>
      )}
    </div>
  );
}

export function PermissionDeniedBanner({
  message = 'You do not have the required permissions to view or modify this resource.',
}: {
  message?: string;
}) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-[12px] border border-[var(--warning)]/30 bg-[var(--warning-soft)] p-4"
    >
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--warning)]" />
      <div>
        <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
          Insufficient Permissions
        </h3>
        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">{message}</p>
      </div>
    </div>
  );
}
