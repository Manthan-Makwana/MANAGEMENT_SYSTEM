import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Laptop, LogOut, Shield, Trash2 } from 'lucide-react';
import { sessionsApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { formatDate, formatRelativeTime } from '@/utils/format';

export function SessionsPage() {
  const { hasPermission, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canManageAll = hasPermission('sessions.manage');
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['sessions', scope],
    queryFn: ({ signal }) => sessionsApi.list(scope, signal),
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => sessionsApi.revoke(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast({ title: 'Session revoked', type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Revocation failed', description: err.message, type: 'error' }),
  });

  const revokeOthersMutation = useMutation({
    mutationFn: () => sessionsApi.revokeOthers(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      toast({
        title: 'Other sessions terminated',
        description: `${res.data.revokedCount} session(s) revoked.`,
        type: 'success',
      });
    },
    onError: (err: Error) => toast({ title: 'Action failed', description: err.message, type: 'error' }),
  });

  const revokeAllMutation = useMutation({
    mutationFn: () => sessionsApi.revokeAll(),
    onSuccess: async () => {
      setLogoutAllOpen(false);
      await logout();
    },
    onError: (err: Error) => toast({ title: 'Action failed', description: err.message, type: 'error' }),
  });

  const sessions = data?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
            Active Sessions
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Inspect signed-in devices and end sessions on unused or unrecognized browsers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageAll && (
            <div className="inline-flex rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-0.5">
              <button
                type="button"
                onClick={() => setScope('mine')}
                className={`rounded-[6px] px-3 py-1.5 text-[12px] font-medium ${
                  scope === 'mine'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                My Sessions
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`rounded-[6px] px-3 py-1.5 text-[12px] font-medium ${
                  scope === 'all'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                All Organization
              </button>
            </div>
          )}

          <Button
            variant="secondary"
            size="sm"
            loading={revokeOthersMutation.isPending}
            onClick={() => revokeOthersMutation.mutate()}
          >
            Logout Other Devices
          </Button>
          <Button
            variant="danger"
            size="sm"
            leftIcon={<LogOut className="h-3.5 w-3.5" />}
            onClick={() => setLogoutAllOpen(true)}
          >
            Logout All Sessions
          </Button>
        </div>
      </div>

      {isError ? (
        <ErrorState
          title="Unable to load sessions"
          message={(error as Error)?.message || 'Server error'}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-[12px]" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<Shield className="h-5 w-5" />}
          title="No active sessions"
          description="Authenticated web sessions will be listed here."
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const owner =
              s.userId && typeof s.userId === 'object'
                ? `${s.userId.firstName} ${s.userId.lastName} (${s.userId.email})`
                : null;
            return (
              <Card key={s._id} padding="md">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--accent)]">
                      <Laptop className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[14px] font-semibold">
                          {s.deviceMetadata?.browser || 'Web Client'} ·{' '}
                          {s.deviceMetadata?.os || 'Unknown OS'}
                        </h2>
                        {s.isCurrent && (
                          <span className="rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                            Current Session
                          </span>
                        )}
                      </div>
                      {owner && scope === 'all' && (
                        <p className="mt-0.5 text-[12px] font-medium text-[var(--accent-text)]">
                          {owner}
                        </p>
                      )}
                      <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                        Started {formatDate(s.createdAt, true)} · Last active{' '}
                        {formatRelativeTime(s.lastActiveAt)} · Expires{' '}
                        {formatDate(s.expiresAt, true)}
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    loading={revokeMutation.isPending}
                    onClick={() => revokeMutation.mutate(s._id)}
                  >
                    Revoke
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={logoutAllOpen}
        onClose={() => setLogoutAllOpen(false)}
        onConfirm={() => revokeAllMutation.mutate()}
        title="Revoke all your sessions?"
        message="You will be signed out immediately across every device, including this browser."
        confirmLabel="Logout All Sessions"
        loading={revokeAllMutation.isPending}
      />
    </div>
  );
}
