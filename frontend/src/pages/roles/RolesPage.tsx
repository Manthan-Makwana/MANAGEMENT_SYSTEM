import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, KeyRound, Lock, Plus, Trash2, Edit3, Minus } from 'lucide-react';
import { rolesApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ALL_PERMISSIONS, type Role } from '@/types';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ConfirmModal } from '@/components/ui/Modal';
import {
  EmptyState,
  ErrorState,
  PermissionDeniedBanner,
  Skeleton,
} from '@/components/ui/States';

export function RolesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null);

  const canRead = hasPermission('roles.read');
  const canManage = hasPermission('roles.manage');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['roles'],
    queryFn: ({ signal }) => rolesApi.list(signal),
    enabled: canRead,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => rolesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast({ title: 'Role deleted', type: 'success' });
      setDeleteTarget(null);
    },
    onError: (err: Error) => toast({ title: 'Delete failed', description: err.message, type: 'error' }),
  });

  if (!canRead) {
    return <PermissionDeniedBanner message="You need roles.read permission to view roles and permissions." />;
  }

  const roles = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
            Roles &amp; Permissions
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Configure workspace roles and granular access permissions.
          </p>
        </div>

        {canManage && (
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => navigate('/roles/new')}
          >
            Create Custom Role
          </Button>
        )}
      </div>

      {isError ? (
        <ErrorState
          title="Unable to load roles"
          message={(error as Error)?.message || 'Failed to retrieve role definitions.'}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Skeleton className="h-72 w-full rounded-[12px]" />
      ) : roles.length === 0 ? (
        <EmptyState
          title="No roles initialized"
          description="Initialize default system roles or create a custom role."
          action={
            canManage ? (
              <Button onClick={() => navigate('/roles/new')}>Create Role</Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {roles.map((role) => (
              <Card key={role._id} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--accent)]">
                        <KeyRound className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="text-[15px] font-semibold">{role.name}</h2>
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {role.permissions.length} permissions · {role.userCount ?? 0} users
                        </span>
                      </div>
                    </div>
                    {role.isSystemRole && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                        <Lock className="h-2.5 w-2.5" /> System
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                    {role.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-standard)] pt-3">
                  <Link
                    to={`/roles/${role._id}`}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-text)] hover:underline"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> {canManage ? 'Configure' : 'Inspect'}
                  </Link>
                  {canManage && !role.isSystemRole && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(role)}
                      aria-label={`Delete ${role.name}`}
                      className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {/* Permission Matrix */}
          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-[var(--border-standard)] px-5 py-4">
              <CardHeader
                title="Permission Matrix"
                description="Comparison of effective permissions across all active roles"
                className="mb-0"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-standard)] bg-[var(--bg-elevated)]/40 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="px-5 py-3">Capability</th>
                    {roles.map((r) => (
                      <th key={r._id} className="px-4 py-3 text-center">
                        {r.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-standard)]">
                  {ALL_PERMISSIONS.map((perm) => (
                    <tr key={perm.key} className="hover:bg-[var(--bg-elevated)]/40">
                      <td className="px-5 py-3">
                        <div className="font-medium text-[var(--text-primary)]">{perm.label}</div>
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">
                          {perm.key}
                        </div>
                      </td>
                      {roles.map((role) => {
                        const granted = role.permissions.includes(perm.key);
                        return (
                          <td key={role._id} className="px-4 py-3 text-center">
                            {granted ? (
                              <span
                                title="Granted"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            ) : (
                              <span
                                title="Not granted"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] opacity-50"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="Delete custom role?"
        message={
          deleteTarget
            ? `Role "${deleteTarget.name}" will be permanently removed. Roles currently assigned to users cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Role"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
