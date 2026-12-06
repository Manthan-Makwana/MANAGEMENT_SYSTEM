import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Search, Trash2 } from 'lucide-react';
import { trashApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { ConfirmModal } from '@/components/ui/Modal';
import {
  EmptyState,
  ErrorState,
  PermissionDeniedBanner,
  TableSkeleton,
} from '@/components/ui/States';
import { formatDate } from '@/utils/format';
import type { User } from '@/types';

export function TrashPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { toast } = useToast();

  const canRestore = hasPermission('users.restore');
  const canDelete = hasPermission('users.delete');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [purgeTarget, setPurgeTarget] = useState<User | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['trash', debouncedSearch],
    queryFn: ({ signal }) => trashApi.list({ search: debouncedSearch || undefined }, signal),
    enabled: canRestore,
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => trashApi.restore(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast({ title: 'Account restored', type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Restore failed', description: err.message, type: 'error' }),
  });

  const bulkRestoreMutation = useMutation({
    mutationFn: (ids: string[]) => trashApi.bulkRestore(ids),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setSelectedIds([]);
      const conflictCount = res.data.conflicts?.length || 0;
      toast({
        title: `Restored ${res.data.restoredCount} account(s)`,
        description: conflictCount > 0 ? `${conflictCount} conflict(s) skipped.` : undefined,
        type: conflictCount > 0 ? 'warning' : 'success',
      });
    },
    onError: (err: Error) => toast({ title: 'Bulk restore failed', description: err.message, type: 'error' }),
  });

  const purgeMutation = useMutation({
    mutationFn: (id: string) => trashApi.permanentDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trash'] });
      toast({ title: 'Account permanently deleted', type: 'success' });
      setPurgeTarget(null);
    },
    onError: (err: Error) => toast({ title: 'Permanent deletion failed', description: err.message, type: 'error' }),
  });

  if (!canRestore) {
    return (
      <PermissionDeniedBanner message="You need users.restore permission to access the Recycle Bin." />
    );
  }

  const users = data?.data?.users || [];
  const retentionDays = data?.data?.retentionDays ?? 30;

  const remainingDays = (deletedAt?: string | null) => {
    if (!deletedAt) return retentionDays;
    const elapsedDays = Math.floor((Date.now() - new Date(deletedAt).getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(0, retentionDays - elapsedDays);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">Recycle Bin</h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Soft-deleted accounts are blocked from signing in and retained for {retentionDays} days.
          </p>
        </div>

        {selectedIds.length > 0 && (
          <Button
            leftIcon={<RotateCcw className="h-4 w-4" />}
            loading={bulkRestoreMutation.isPending}
            onClick={() => bulkRestoreMutation.mutate(selectedIds)}
          >
            Restore Selected ({selectedIds.length})
          </Button>
        )}
      </div>

      <Card padding="sm">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search deleted accounts..."
            aria-label="Search recycle bin"
            className="h-10 sm:h-9 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] pr-3 pl-9 text-[13px]"
          />
        </div>
      </Card>

      {isError ? (
        <ErrorState
          title="Unable to load Recycle Bin"
          message={(error as Error)?.message || 'Server error'}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Card padding="none">
          <TableSkeleton rows={4} cols={5} />
        </Card>
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Trash2 className="h-5 w-5" />}
          title="Recycle Bin is empty"
          description="Soft-deleted user accounts will appear here during their retention period."
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border-standard)] bg-[var(--bg-elevated)]/40 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all deleted users"
                      checked={users.length > 0 && users.every((u) => selectedIds.includes(u._id))}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? users.map((u) => u._id) : [])
                      }
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                  </th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Deleted On</th>
                  <th className="px-4 py-3">Retention Left</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-standard)]">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-[var(--bg-elevated)]/50">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(u._id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, u._id] : prev.filter((x) => x !== u._id),
                          )
                        }
                        aria-label={`Select ${u.email}`}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          src={u.avatar}
                          firstName={u.firstName || u.username || u.email}
                          lastName={u.lastName}
                          size="sm"
                        />
                        <div>
                          <p className="font-medium">
                            {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || u.email}
                          </p>
                          <p className="text-[12px] text-[var(--text-muted)]">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)] tabular-nums">
                      {formatDate(u.deletedAt, true)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-[var(--warning)]/30 bg-[var(--warning-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--warning)] tabular-nums">
                        {remainingDays(u.deletedAt)} days left
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                          loading={restoreMutation.isPending}
                          onClick={() => restoreMutation.mutate(u._id)}
                        >
                          Restore
                        </Button>
                        {canDelete && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setPurgeTarget(u)}
                          >
                            Delete Forever
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmModal
        open={Boolean(purgeTarget)}
        onClose={() => setPurgeTarget(null)}
        onConfirm={() => purgeTarget && purgeMutation.mutate(purgeTarget._id)}
        title="Permanently delete account?"
        message={
          purgeTarget
            ? `This will irreversibly remove ${purgeTarget.firstName} ${purgeTarget.lastName} (${purgeTarget.email}) from your workspace. Audit logs will retain reference metadata.`
            : ''
        }
        confirmLabel="Permanently Delete"
        loading={purgeMutation.isPending}
      />
    </div>
  );
}
