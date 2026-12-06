import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { notificationsApi } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { formatRelativeTime } from '@/utils/format';
import { cn } from '@/utils/cn';

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [typeFilter, setTypeFilter] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['notifications', filter, typeFilter],
    queryFn: ({ signal }) =>
      notificationsApi.list({ filter, type: typeFilter || undefined }, signal),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err: Error) => toast({ title: 'Update failed', description: err.message, type: 'error' }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast({ title: 'All notifications marked as read', type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Update failed', description: err.message, type: 'error' }),
  });

  const items = data?.data?.items || [];
  const unreadCount = data?.data?.unreadCount ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
            Notifications
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Real-time operational alerts generated from persisted system and security events ({unreadCount} unread).
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          disabled={unreadCount === 0}
          loading={markAllMutation.isPending}
          leftIcon={<CheckCheck className="h-4 w-4" />}
          onClick={() => markAllMutation.mutate()}
        >
          Mark All as Read
        </Button>
      </div>

      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] p-0.5">
          {(['all', 'unread'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                'rounded-[6px] px-3 py-1.5 text-[12px] font-medium capitalize',
                filter === f
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)]',
              )}
            >
              {f}
            </button>
          ))}
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter notifications by type"
          className="h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] px-3 text-[12px]"
        >
          <option value="">All Categories</option>
          <option value="registration">Registrations</option>
          <option value="security">Security Alerts</option>
          <option value="suspension">Suspensions</option>
          <option value="role_change">Role Changes</option>
          <option value="restoration">Restorations</option>
        </select>
      </Card>

      {isError ? (
        <ErrorState
          title="Unable to load notifications"
          message={(error as Error)?.message || 'Server error'}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-[12px]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title="No notifications"
          description="Notifications are generated automatically from real platform events."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const isUnread = !item.readAt;
            return (
              <Card
                key={item._id}
                padding="md"
                className={cn(
                  'transition-colors',
                  isUnread && 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/25',
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {isUnread && (
                        <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-label="Unread" />
                      )}
                      <h2 className="text-[14px] font-semibold">{item.title}</h2>
                      <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium uppercase text-[var(--text-muted)]">
                        {item.type.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{item.message}</p>
                    <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>

                  {isUnread && (
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                      loading={markReadMutation.isPending}
                      onClick={() => markReadMutation.mutate(item._id)}
                    >
                      Mark Read
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
