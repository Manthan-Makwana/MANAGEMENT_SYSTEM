import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Search, Trash2, UserMinus, UserPlus } from 'lucide-react';
import { groupsApi, usersApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { RoleBadge, StatusBadge } from '@/components/ui/Badge';
import { ConfirmModal, Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, PermissionDeniedBanner, Skeleton } from '@/components/ui/States';
import { getRoleName } from '@/utils/format';

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { toast } = useToast();

  const canRead = hasPermission('groups.read');
  const canManage = hasPermission('groups.manage');

  const [memberSearch, setMemberSearch] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['group', id],
    queryFn: ({ signal }) => groupsApi.getById(id!, signal),
    enabled: Boolean(id) && canRead,
  });

  const { data: allUsersRes } = useQuery({
    queryKey: ['users', 'group-picker'],
    queryFn: ({ signal }) => usersApi.list({ limit: 100 }, signal),
    enabled: addModalOpen && hasPermission('users.read'),
  });

  const addMembersMutation = useMutation({
    mutationFn: (userIds: string[]) => groupsApi.addMembers(id!, userIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', id] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast({ title: 'Members added to group', type: 'success' });
      setAddModalOpen(false);
      setSelectedUserIds([]);
    },
    onError: (err: Error) => toast({ title: 'Failed to add members', description: err.message, type: 'error' }),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (userId: string) => groupsApi.removeMember(id!, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group', id] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast({ title: 'Member removed from group', type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Removal failed', description: err.message, type: 'error' }),
  });

  const deleteGroupMutation = useMutation({
    mutationFn: () => groupsApi.remove(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast({ title: 'Group deleted', type: 'success' });
      navigate('/groups');
    },
    onError: (err: Error) => toast({ title: 'Delete failed', description: err.message, type: 'error' }),
  });

  const members = useMemo(() => data?.data?.members || [], [data?.data?.members]);
  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        `${m.firstName} ${m.lastName}`.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q),
    );
  }, [members, memberSearch]);

  if (!canRead) {
    return <PermissionDeniedBanner message="You need groups.read permission to view group details." />;
  }

  if (isLoading) return <Skeleton className="h-80 w-full rounded-[12px]" />;
  if (isError || !data?.data?.group) {
    return (
      <ErrorState
        title="Unable to load group"
        message={(error as Error)?.message || 'Group not found'}
        onRetry={() => refetch()}
      />
    );
  }

  const { group } = data.data;
  const currentMemberIds = new Set(members.map((m) => m._id));
  const candidateUsers = (allUsersRes?.data || []).filter((u) => !currentMemberIds.has(u._id));

  return (
    <div className="space-y-5">
      <Link to="/groups">
        <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
          All Groups
        </Button>
      </Link>

      <Card padding="lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] font-semibold tracking-tight">{group.name}</h1>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              {group.description || 'No description provided.'}
            </p>
          </div>
          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                leftIcon={<UserPlus className="h-4 w-4" />}
                onClick={() => setAddModalOpen(true)}
              >
                Add Members
              </Button>
              <Button
                size="sm"
                variant="danger"
                leftIcon={<Trash2 className="h-4 w-4" />}
                onClick={() => setDeleteOpen(true)}
              >
                Delete Group
              </Button>
            </div>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader
          title={`Group Members (${members.length})`}
          description="Search or manage users assigned to this group"
          action={
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search members..."
                aria-label="Search group members"
                className="h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] pr-3 pl-8 text-[12px]"
              />
            </div>
          }
        />

        {filteredMembers.length === 0 ? (
          <EmptyState
            title="No members in this group"
            description="Add users to collaborate and organize departmental access."
          />
        ) : (
          <div className="divide-y divide-[var(--border-standard)]">
            {filteredMembers.map((m) => (
              <div key={m._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <Link to={`/users/${m._id}`} className="flex items-center gap-3">
                  <Avatar src={m.avatar} firstName={m.firstName} lastName={m.lastName} size="sm" />
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-primary)]">
                      {m.firstName} {m.lastName}
                    </p>
                    <p className="text-[12px] text-[var(--text-muted)]">{m.email}</p>
                  </div>
                </Link>
                <div className="flex items-center gap-2.5">
                  <RoleBadge name={getRoleName(m.roleId)} />
                  <StatusBadge status={m.status} />
                  {canManage && (
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<UserMinus className="h-3.5 w-3.5 text-[var(--danger)]" />}
                      loading={removeMemberMutation.isPending}
                      onClick={() => removeMemberMutation.mutate(m._id)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Users to Group"
        description="Select users to assign to this group"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={selectedUserIds.length === 0}
              loading={addMembersMutation.isPending}
              onClick={() => addMembersMutation.mutate(selectedUserIds)}
            >
              Add ({selectedUserIds.length})
            </Button>
          </>
        }
      >
        {candidateUsers.length === 0 ? (
          <p className="text-[13px] text-[var(--text-muted)]">
            All available users are already members of this group.
          </p>
        ) : (
          <div className="max-h-64 space-y-1.5 overflow-y-auto">
            {candidateUsers.map((u) => {
              const checked = selectedUserIds.includes(u._id);
              return (
                <label
                  key={u._id}
                  className="flex cursor-pointer items-center gap-3 rounded-[8px] border border-[var(--border-standard)] p-2.5 hover:bg-[var(--bg-elevated)]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedUserIds((prev) =>
                        checked ? prev.filter((x) => x !== u._id) : [...prev, u._id],
                      )
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <Avatar src={u.avatar} firstName={u.firstName} lastName={u.lastName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">
                      {u.firstName} {u.lastName}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">{u.email}</p>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteGroupMutation.mutate()}
        title="Delete this group?"
        message="Members will be unassigned from this group, but their user accounts will remain intact."
        confirmLabel="Delete Group"
        loading={deleteGroupMutation.isPending}
      />
    </div>
  );
}
