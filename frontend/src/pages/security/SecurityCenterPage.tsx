import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Lock, ShieldAlert, ShieldCheck, Unlock, UserX } from 'lucide-react';
import { securityApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import {
  EmptyState,
  ErrorState,
  PermissionDeniedBanner,
  Skeleton,
} from '@/components/ui/States';
import { formatDate } from '@/utils/format';

export function SecurityCenterPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canRead = hasPermission('audit.read');
  const canUpdateUsers = hasPermission('users.update');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['security', 'summary'],
    queryFn: ({ signal }) => securityApi.summary(signal),
    enabled: canRead,
  });

  const unlockMutation = useMutation({
    mutationFn: (id: string) => securityApi.unlockUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['security'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({ title: 'Account unlocked', type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Unlock failed', description: err.message, type: 'error' }),
  });

  if (!canRead) {
    return (
      <PermissionDeniedBanner message="You need audit.read permission to view the Security Center." />
    );
  }

  const summary = data?.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
          Security Center
        </h1>
        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
          Live authentication failures, account lockouts, suspended accounts, and active session telemetry.
        </p>
      </div>

      {isError ? (
        <ErrorState
          title="Unable to load security posture"
          message={(error as Error)?.message || 'Server error'}
          onRetry={() => refetch()}
        />
      ) : isLoading || !summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-[12px]" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: 'FAILED LOGINS (24H)',
                value: summary.failedLogins24h,
                icon: <ShieldAlert className="h-4 w-4 text-[var(--danger)]" />,
              },
              {
                label: 'LOCKED ACCOUNTS',
                value: summary.lockedAccountsCount,
                icon: <Lock className="h-4 w-4 text-[var(--danger)]" />,
              },
              {
                label: 'SUSPENDED ACCOUNTS',
                value: summary.suspendedAccountsCount,
                icon: <UserX className="h-4 w-4 text-[var(--warning)]" />,
              },
              {
                label: 'ACTIVE SESSIONS',
                value: summary.activeSessionsCount,
                icon: <ShieldCheck className="h-4 w-4 text-[var(--success)]" />,
              },
              {
                label: 'RECOVERY EVENTS (7D)',
                value: summary.passwordResets7d,
                icon: <KeyRound className="h-4 w-4 text-[var(--accent)]" />,
              },
            ].map((item) => (
              <Card key={item.label}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {item.label}
                  </span>
                  {item.icon}
                </div>
                <p className="mt-3 text-[28px] font-bold tabular-nums">{item.value}</p>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Locked & Suspended Accounts"
                description="Accounts currently blocked from signing in"
              />
              {summary.lockedAccounts.length === 0 && summary.suspendedAccounts.length === 0 ? (
                <EmptyState
                  title="No locked or suspended accounts"
                  description="All non-deleted user accounts are currently unlocked."
                  className="border-0 py-10"
                />
              ) : (
                <div className="divide-y divide-[var(--border-standard)]">
                  {[...summary.lockedAccounts, ...summary.suspendedAccounts].map((u) => (
                    <div key={u._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <Link
                          to={`/users/${u._id}`}
                          className="text-[13px] font-medium hover:underline"
                        >
                          {u.firstName} {u.lastName}
                        </Link>
                        <p className="text-[12px] text-[var(--text-muted)]">
                          {u.email} · Failed attempts: {u.failedLoginAttempts}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={u.status} />
                        {canUpdateUsers && u.status === 'Locked' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={<Unlock className="h-3.5 w-3.5" />}
                            loading={unlockMutation.isPending}
                            onClick={() => unlockMutation.mutate(u._id)}
                          >
                            Unlock
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Recent Security Events"
                description="Latest authentication and authorization audit entries"
                action={
                  <Link
                    to="/activity-logs"
                    className="text-[12px] font-medium text-[var(--accent-text)] hover:underline"
                  >
                    Full Audit Log →
                  </Link>
                }
              />
              {summary.recentSecurityEvents.length === 0 ? (
                <EmptyState
                  title="No security events yet"
                  description="Authentication and security events will appear here."
                  className="border-0 py-10"
                />
              ) : (
                <div className="divide-y divide-[var(--border-standard)]">
                  {summary.recentSecurityEvents.map((ev) => (
                    <div key={ev._id} className="flex items-center justify-between gap-2 py-2.5 text-[13px]">
                      <div>
                        <p className="font-mono text-[12px] font-medium">{ev.action}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Outcome: {ev.outcome} · {ev.eventId}
                        </p>
                      </div>
                      <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                        {formatDate(ev.createdAt, true)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
