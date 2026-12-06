import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  Building2,
  Calendar,
  Edit3,
  KeyRound,
  Mail,
  Phone,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { sessionsApi, usersApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { RoleBadge, StatusBadge } from '@/components/ui/Badge';
import { ConfirmModal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, PermissionDeniedBanner, Skeleton } from '@/components/ui/States';
import { formatDate, formatRelativeTime, getRoleName } from '@/utils/format';
import { cn } from '@/utils/cn';

type TabKey = 'overview' | 'activity' | 'permissions' | 'sessions' | 'security';

export function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = useState<TabKey>('overview');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canRead = hasPermission('users.read');
  const canUpdate = hasPermission('users.update');
  const canDelete = hasPermission('users.delete');
  const canManageSessions = hasPermission('sessions.manage');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['user', id],
    queryFn: ({ signal }) => usersApi.getById(id!, signal),
    enabled: Boolean(id) && canRead,
  });

  const statusMutation = useMutation({
    mutationFn: (status: 'Active' | 'Suspended') => usersApi.update(id!, { status }),
    onSuccess: (_, status) => {
      queryClient.invalidateQueries({ queryKey: ['user', id] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({ title: `Account marked as ${status}`, type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Status update failed', description: err.message, type: 'error' }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => usersApi.remove(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({ title: 'User moved to Recycle Bin', type: 'success' });
      navigate('/users');
    },
    onError: (err: Error) => toast({ title: 'Delete failed', description: err.message, type: 'error' }),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (sessionId: string) => sessionsApi.revoke(sessionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user', id] });
      toast({ title: 'Session revoked', type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Revocation failed', description: err.message, type: 'error' }),
  });

  if (!canRead) {
    return <PermissionDeniedBanner message="You need users.read permission to view user profiles." />;
  }

  if (isLoading) {
    return <Skeleton className="h-96 w-full rounded-[12px]" />;
  }

  if (isError || !data?.data?.user) {
    return (
      <ErrorState
        title="Unable to load user profile"
        message={(error as Error)?.message || 'User record could not be retrieved.'}
        onRetry={() => refetch()}
      />
    );
  }

  const { user: profile, permissions, sessions, recentActivity } = data.data;

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'activity', label: 'Activity' },
    { key: 'permissions', label: 'Permissions' },
    { key: 'sessions', label: 'Sessions' },
    { key: 'security', label: 'Security' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <Link to="/users">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
            All Users
          </Button>
        </Link>
      </div>

      {/* Header Card */}
      <Card padding="lg">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar
              src={profile.avatar}
              firstName={profile.firstName}
              lastName={profile.lastName}
              size="xl"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight">
                  {profile.firstName} {profile.lastName}
                </h1>
                <StatusBadge status={profile.status} />
                <RoleBadge name={getRoleName(profile.roleId)} />
              </div>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                @{profile.username} · <span className="font-mono">{profile.userId}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canUpdate && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                  onClick={() => navigate(`/users/${profile._id}/edit`)}
                >
                  Edit
                </Button>
                {profile.status === 'Suspended' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<UserCheck className="h-3.5 w-3.5 text-[var(--success)]" />}
                    loading={statusMutation.isPending}
                    onClick={() => statusMutation.mutate('Active')}
                  >
                    Reactivate
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<UserX className="h-3.5 w-3.5 text-[var(--warning)]" />}
                    loading={statusMutation.isPending}
                    onClick={() => statusMutation.mutate('Suspended')}
                  >
                    Suspend
                  </Button>
                )}
              </>
            )}
            {canDelete && (
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setDeleteOpen(true)}
              >
                Delete
              </Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-6 flex gap-1 overflow-x-auto border-t border-[var(--border-standard)] pt-3">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                'rounded-[8px] px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap',
                tab === t.key
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card>
            <CardHeader title="Contact & Organization" />
            <dl className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Mail className="h-4 w-4" /> Email
                </dt>
                <dd className="font-medium text-[var(--text-primary)]">{profile.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Phone className="h-4 w-4" /> Phone
                </dt>
                <dd className="text-[var(--text-primary)]">{profile.phone || 'Not provided'}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Building2 className="h-4 w-4" /> Department
                </dt>
                <dd className="text-[var(--text-primary)]">
                  {profile.department || 'Unassigned'}
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader title="Account Lifecycle" />
            <dl className="space-y-3 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Calendar className="h-4 w-4" /> Created
                </dt>
                <dd className="tabular-nums">{formatDate(profile.createdAt, true)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Activity className="h-4 w-4" /> Last Login
                </dt>
                <dd>{formatRelativeTime(profile.lastLoginAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Shield className="h-4 w-4" /> Email Verified
                </dt>
                <dd>{profile.emailVerified ? 'Verified' : 'Unverified'}</dd>
              </div>
            </dl>
          </Card>
        </div>
      )}

      {tab === 'activity' && (
        <Card>
          <CardHeader title="Recent Audit Activity" description="Persistent events involving this user" />
          {recentActivity.length === 0 ? (
            <EmptyState
              title="No recorded activity"
              description="Audit events for this account will appear here as actions occur."
            />
          ) : (
            <ul className="divide-y divide-[var(--border-standard)]">
              {recentActivity.map((ev) => (
                <li key={ev._id} className="flex items-center justify-between gap-3 py-3 text-[13px]">
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">{ev.action}</p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Outcome: {ev.outcome} · Event ID: {ev.eventId}
                    </p>
                  </div>
                  <span className="text-[12px] text-[var(--text-secondary)]">
                    {formatDate(ev.createdAt, true)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'permissions' && (
        <Card>
          <CardHeader
            title="Effective Role Permissions"
            description={`Granted by role: ${getRoleName(profile.roleId)}`}
          />
          {permissions.length === 0 ? (
            <EmptyState
              title="No permissions assigned"
              description="Assign a role with permissions to grant system capabilities."
            />
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {permissions.map((perm) => (
                <div
                  key={perm}
                  className="flex items-center gap-2 rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-elevated)]/40 px-3 py-2 text-[12px] font-mono"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>{perm}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'sessions' && (
        <Card>
          <CardHeader title="Active Web Sessions" description="Currently signed-in devices and browsers" />
          {sessions.length === 0 ? (
            <EmptyState
              title="No active sessions"
              description="This user does not currently have any active web sessions."
            />
          ) : (
            <div className="divide-y divide-[var(--border-standard)]">
              {sessions.map((s) => (
                <div key={s._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-[13px] font-medium">
                      {s.deviceMetadata?.browser || 'Browser'} on {s.deviceMetadata?.os || 'Unknown OS'}
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Last active: {formatRelativeTime(s.lastActiveAt)} · Expires:{' '}
                      {formatDate(s.expiresAt, true)}
                    </p>
                  </div>
                  {canManageSessions && !s.revokedAt && (
                    <Button
                      size="sm"
                      variant="danger"
                      loading={revokeSessionMutation.isPending}
                      onClick={() => revokeSessionMutation.mutate(s._id)}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'security' && (
        <Card>
          <CardHeader title="Account Security Posture" />
          <dl className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-[var(--text-muted)]">
                <ShieldAlert className="h-4 w-4" /> Failed Login Attempts
              </dt>
              <dd className="font-semibold tabular-nums">{profile.failedLoginAttempts}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[var(--text-muted)]">Lockout Expiration</dt>
              <dd>
                {profile.lockedUntil ? formatDate(profile.lockedUntil, true) : 'Not locked'}
              </dd>
            </div>
          </dl>
        </Card>
      )}

      <ConfirmModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Move user to Recycle Bin?"
        message="This account will be soft-deleted, blocked from authentication, and recoverable from the Recycle Bin."
        confirmLabel="Move to Recycle Bin"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
