import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Plus, Search, Users, ArrowRight } from 'lucide-react';
import { groupsApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import {
  EmptyState,
  ErrorState,
  PermissionDeniedBanner,
  Skeleton,
} from '@/components/ui/States';
import { formatDate } from '@/utils/format';

export function GroupsPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { toast } = useToast();

  const canRead = hasPermission('groups.read');
  const canManage = hasPermission('groups.manage');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['groups', debouncedSearch],
    queryFn: ({ signal }) => groupsApi.list({ search: debouncedSearch || undefined }, signal),
    enabled: canRead,
  });

  const createMutation = useMutation({
    mutationFn: () => groupsApi.create({ name: name.trim(), description: description.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast({ title: 'Group created', type: 'success' });
      setCreateOpen(false);
      setName('');
      setDescription('');
    },
    onError: (err: Error) => toast({ title: 'Create failed', description: err.message, type: 'error' }),
  });

  if (!canRead) {
    return <PermissionDeniedBanner message="You need groups.read permission to view user groups." />;
  }

  const groups = data?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">User Groups</h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Organize users into departments and teams without bypassing role authorization.
          </p>
        </div>

        {canManage && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            Create Group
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
            placeholder="Search groups or departments..."
            aria-label="Search groups"
            className="h-10 sm:h-9 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] pr-3 pl-9 text-[13px] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </Card>

      {isError ? (
        <ErrorState
          title="Failed to load groups"
          message={(error as Error)?.message || 'Server error'}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-[12px]" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          title="No groups created yet"
          description="Create departments or functional groups to organize user accounts."
          action={
            canManage ? (
              <Button onClick={() => setCreateOpen(true)}>Create First Group</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <Card key={group._id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--accent)]">
                      <FolderKanban className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="text-[15px] font-semibold">{group.name}</h2>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Created {formatDate(group.createdAt)}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
                    <Users className="h-3 w-3 text-[var(--accent)]" />
                    {group.memberCount ?? 0}
                  </span>
                </div>
                <p className="mt-3 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                  {group.description || 'No description assigned.'}
                </p>
              </div>

              <div className="mt-4 border-t border-[var(--border-standard)] pt-3">
                <Link
                  to={`/groups/${group._id}`}
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--accent-text)] hover:underline"
                >
                  Manage Group <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create User Group"
        description="Define a department or organizational group"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={createMutation.isPending}
              disabled={!name.trim()}
              onClick={() => createMutation.mutate()}
            >
              Create Group
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Group Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Platform Engineering"
            required
          />
          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Purpose and scope of this group..."
          />
        </div>
      </Modal>
    </div>
  );
}
