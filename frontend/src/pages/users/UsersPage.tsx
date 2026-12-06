import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  ArrowUpDown,
  Columns3,
  Download,
  Edit3,
  Eye,
  FilterX,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { rolesApi, usersApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useDebounce } from '@/hooks/useDebounce';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { RoleBadge, StatusBadge } from '@/components/ui/Badge';
import { ConfirmModal } from '@/components/ui/Modal';
import {
  EmptyState,
  ErrorState,
  PermissionDeniedBanner,
  TableSkeleton,
} from '@/components/ui/States';
import { formatDate, formatRelativeTime, getRoleName } from '@/utils/format';
import type { AccountStatus, User } from '@/types';

const columnHelper = createColumnHelper<User>();

export function UsersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { toast } = useToast();

  const canRead = hasPermission('users.read');
  const canCreate = hasPermission('users.create');
  const canUpdate = hasPermission('users.update');
  const canDelete = hasPermission('users.delete');
  const canExport = hasPermission('users.export');

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>(
    (searchParams.get('status') as AccountStatus) || '',
  );
  const [roleFilter, setRoleFilter] = useState(searchParams.get('roleId') || '');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [limit, setLimit] = useState(10);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({
    userId: true,
    user: true,
    email: true,
    role: true,
    status: true,
    createdAt: true,
    lastLoginAt: true,
  });
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkStatusTarget, setBulkStatusTarget] = useState<AccountStatus | ''>('');

  const { data: rolesRes } = useQuery({
    queryKey: ['roles'],
    queryFn: ({ signal }) => rolesApi.list(signal),
    enabled: hasPermission('roles.read'),
  });

  const queryParams = useMemo(
    () => ({
      page,
      limit,
      search: debouncedSearch || undefined,
      status: statusFilter || undefined,
      roleId: roleFilter || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      sortBy,
      sortOrder,
    }),
    [page, limit, debouncedSearch, statusFilter, roleFilter, dateFrom, dateTo, sortBy, sortOrder],
  );

  const {
    data: usersRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['users', queryParams],
    queryFn: ({ signal }) => usersApi.list(queryParams, signal),
    enabled: canRead,
    placeholderData: (prev) => prev,
  });

  const users = usersRes?.data || [];
  const meta = usersRes?.meta || { page: 1, limit: 10, total: 0, totalPages: 1 };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => usersApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({ title: 'User moved to Recycle Bin', type: 'success' });
      setDeleteTarget(null);
    },
    onError: (err: Error) => {
      toast({ title: 'Delete failed', description: err.message, type: 'error' });
    },
  });

  const bulkStatusMutation = useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: AccountStatus }) =>
      usersApi.bulkStatus(ids, status),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setSelectedIds({});
      setBulkStatusTarget('');
      toast({
        title: 'Bulk status updated',
        description: `${res.data.modifiedCount} account(s) updated.`,
        type: 'success',
      });
    },
    onError: (err: Error) => {
      toast({ title: 'Bulk update failed', description: err.message, type: 'error' });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids: string[]) => usersApi.bulkDelete(ids),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setSelectedIds({});
      setBulkDeleteOpen(false);
      toast({
        title: 'Users moved to Recycle Bin',
        description: `${res.data.modifiedCount} account(s) soft-deleted.`,
        type: 'success',
      });
    },
    onError: (err: Error) => {
      toast({ title: 'Bulk deletion failed', description: err.message, type: 'error' });
    },
  });

  const selectedIdList = useMemo(
    () => Object.entries(selectedIds).filter(([, checked]) => checked).map(([id]) => id),
    [selectedIds],
  );

  const toggleSort = useCallback(
    (field: string) => {
      if (sortBy === field) {
        setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortBy(field);
        setSortOrder('asc');
      }
      setPage(1);
    },
    [sortBy],
  );

  const clearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setRoleFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    setSearchParams({});
  };

  const handleExport = async (format: 'csv' | 'xlsx') => {
    try {
      const blob = await usersApi.exportFile(format, queryParams);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `usernex-users-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: `Exported ${format.toUpperCase()}`, type: 'success' });
    } catch (err) {
      toast({ title: 'Export failed', description: (err as Error).message, type: 'error' });
    }
  };

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: 'select',
        header: () => (
          <input
            type="checkbox"
            aria-label="Select all users on this page"
            checked={users.length > 0 && users.every((u) => selectedIds[u._id])}
            onChange={(e) => {
              const next: Record<string, boolean> = {};
              if (e.target.checked) {
                users.forEach((u) => {
                  next[u._id] = true;
                });
              }
              setSelectedIds(next);
            }}
            className="h-4 w-4 accent-[var(--accent)]"
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            aria-label={`Select ${row.original.firstName} ${row.original.lastName}`}
            checked={Boolean(selectedIds[row.original._id])}
            onChange={(e) =>
              setSelectedIds((prev) => ({ ...prev, [row.original._id]: e.target.checked }))
            }
            className="h-4 w-4 accent-[var(--accent)]"
          />
        ),
      }),
      columnHelper.accessor('userId', {
        id: 'userId',
        header: 'User ID',
        cell: ({ row, getValue }) => (
          <span className="font-mono text-[12px] text-[var(--text-secondary)]">
            {getValue() || `UNX-${row.original._id.slice(-6).toUpperCase()}`}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'user',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('firstName')}
            className="inline-flex items-center gap-1 font-semibold uppercase hover:text-[var(--text-primary)]"
          >
            Full Name <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const fullName =
            [row.original.firstName, row.original.lastName].filter(Boolean).join(' ') ||
            row.original.username ||
            row.original.email;
          return (
            <Link
              to={`/users/${row.original._id}`}
              className="flex items-center gap-2.5 hover:underline"
            >
              <Avatar
                src={row.original.avatar}
                firstName={row.original.firstName || fullName}
                lastName={row.original.lastName}
                size="sm"
              />
              <div>
                <p className="font-medium text-[var(--text-primary)]">{fullName}</p>
                {row.original.username && (
                  <p className="text-[11px] text-[var(--text-muted)]">@{row.original.username}</p>
                )}
              </div>
            </Link>
          );
        },
      }),
      columnHelper.accessor('email', {
        id: 'email',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('email')}
            className="inline-flex items-center gap-1 font-semibold uppercase hover:text-[var(--text-primary)]"
          >
            Email <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: (info) => <span className="text-[var(--text-secondary)]">{info.getValue()}</span>,
      }),
      columnHelper.display({
        id: 'role',
        header: 'Role',
        cell: ({ row }) => <RoleBadge name={getRoleName(row.original.roleId)} />,
      }),
      columnHelper.accessor('status', {
        id: 'status',
        header: 'Status',
        cell: (info) => <StatusBadge status={info.getValue()} />,
      }),
      columnHelper.accessor('createdAt', {
        id: 'createdAt',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('createdAt')}
            className="inline-flex items-center gap-1 font-semibold uppercase hover:text-[var(--text-primary)]"
          >
            Date Joined <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: (info) => (
          <span className="text-[var(--text-secondary)] tabular-nums">
            {formatDate(info.getValue())}
          </span>
        ),
      }),
      columnHelper.accessor('lastLoginAt', {
        id: 'lastLoginAt',
        header: 'Last Active',
        cell: (info) => (
          <span className="text-[var(--text-secondary)]">
            {formatRelativeTime(info.getValue())}
          </span>
        ),
      }),
      columnHelper.display({
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => navigate(`/users/${row.original._id}`)}
              title="View user profile"
              aria-label={`View ${row.original.firstName}`}
              className="rounded-[6px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <Eye className="h-4 w-4" />
            </button>
            {canUpdate && (
              <button
                type="button"
                onClick={() => navigate(`/users/${row.original._id}/edit`)}
                title="Edit user"
                aria-label={`Edit ${row.original.firstName}`}
                className="rounded-[6px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent)]"
              >
                <Edit3 className="h-4 w-4" />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={() => setDeleteTarget(row.original)}
                title="Move to Recycle Bin"
                aria-label={`Delete ${row.original.firstName}`}
                className="rounded-[6px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ),
      }),
    ],
    [users, selectedIds, canUpdate, canDelete, navigate, toggleSort],
  );

  const table = useReactTable({
    data: users,
    columns,
    state: { columnVisibility },
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
  });

  if (!canRead) {
    return <PermissionDeniedBanner message="You need users.read permission to view the user directory." />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">All Users</h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Search, filter, audit, and manage user accounts across your organization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
            <>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => handleExport('csv')}
              >
                CSV
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => handleExport('xlsx')}
              >
                XLSX
              </Button>
            </>
          )}
          {canCreate && (
            <Button
              variant="primary"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => navigate('/users/new')}
            >
              Create User
            </Button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, username, or ID..."
              aria-label="Search users"
              className="h-10 sm:h-9 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] pr-3 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by role"
            className="h-10 sm:h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] px-3 text-[13px] md:col-span-2"
          >
            <option value="">All Roles</option>
            {rolesRes?.data?.map((r) => (
              <option key={r._id} value={r._id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as AccountStatus | '');
              setPage(1);
            }}
            aria-label="Filter by status"
            className="h-10 sm:h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] px-3 text-[13px] md:col-span-2"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Pending">Pending</option>
            <option value="Suspended">Suspended</option>
            <option value="Locked">Locked</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Joined from date"
            className="h-10 sm:h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] px-2.5 text-[12px] md:col-span-2"
          />

          <div className="flex items-center justify-end gap-2 md:col-span-2">
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<FilterX className="h-3.5 w-3.5" />}
              onClick={clearFilters}
            >
              Clear
            </Button>

            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Columns3 className="h-3.5 w-3.5" />}
                onClick={() => setColumnMenuOpen((p) => !p)}
              >
                Columns
              </Button>
              {columnMenuOpen && (
                <div className="absolute right-0 z-20 mt-1.5 w-48 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-2">
                  {table
                    .getAllLeafColumns()
                    .filter((c) => !['select', 'actions'].includes(c.id))
                    .map((col) => (
                      <label
                        key={col.id}
                        className="flex cursor-pointer items-center gap-2 rounded-[6px] px-2 py-1.5 text-[12px] hover:bg-[var(--bg-elevated)]"
                      >
                        <input
                          type="checkbox"
                          checked={col.getIsVisible()}
                          onChange={col.getToggleVisibilityHandler()}
                          className="accent-[var(--accent)]"
                        />
                        <span className="capitalize">{col.id}</span>
                      </label>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIdList.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2">
            <span className="text-[12px] font-semibold text-[var(--accent-text)]">
              {selectedIdList.length} user(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {canUpdate && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={bulkStatusTarget}
                    onChange={(e) => setBulkStatusTarget(e.target.value as AccountStatus | '')}
                    aria-label="Bulk status action"
                    className="h-8 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 text-[12px]"
                  >
                    <option value="">Set Status...</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!bulkStatusTarget}
                    loading={bulkStatusMutation.isPending}
                    onClick={() => {
                      if (bulkStatusTarget) {
                        bulkStatusMutation.mutate({ ids: selectedIdList, status: bulkStatusTarget });
                      }
                    }}
                  >
                    Apply
                  </Button>
                </div>
              )}
              {canDelete && (
                <Button
                  size="sm"
                  variant="danger"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => setBulkDeleteOpen(true)}
                >
                  Delete Selected
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Main Content */}
      {isError ? (
        <ErrorState
          title="Failed to load users"
          message={(error as Error)?.message || 'Unable to load user directory right now.'}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Card padding="none">
          <TableSkeleton rows={6} cols={6} />
        </Card>
      ) : users.length === 0 ? (
        <EmptyState
          title="No users found"
          description={
            debouncedSearch || statusFilter || roleFilter || dateFrom
              ? 'No accounts match your active filters. Try clearing filters.'
              : 'No active user accounts match this view yet.'
          }
          action={
            debouncedSearch || statusFilter || roleFilter ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear All Filters
              </Button>
            ) : canCreate ? (
              <Button onClick={() => navigate('/users/new')}>Create First User</Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card padding="none" className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  {table.getHeaderGroups().map((hg) => (
                    <tr
                      key={hg.id}
                      className="border-b border-[var(--border-standard)] bg-[var(--bg-elevated)]/40 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                    >
                      {hg.headers.map((header) => (
                        <th key={header.id} className="px-4 py-3">
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-[var(--border-standard)]">
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[var(--bg-elevated)]/50"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile User Cards */}
          <div className="space-y-3 md:hidden">
            {users.map((u) => (
              <Card key={u._id} padding="sm" className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/users/${u._id}`} className="flex items-center gap-3">
                    <Avatar
                      src={u.avatar}
                      firstName={u.firstName}
                      lastName={u.lastName}
                      size="md"
                    />
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {u.firstName} {u.lastName}
                      </p>
                      <p className="text-[12px] text-[var(--text-muted)]">{u.email}</p>
                    </div>
                  </Link>
                  <StatusBadge status={u.status} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-standard)] pt-2.5 text-[12px]">
                  <div className="flex items-center gap-2">
                    <RoleBadge name={getRoleName(u.roleId)} />
                    <span className="font-mono text-[var(--text-muted)]">{u.userId}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="ghost" onClick={() => navigate(`/users/${u._id}`)}>
                      View
                    </Button>
                    {canUpdate && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/users/${u._id}/edit`)}
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
              <span className="tabular-nums">
                Showing {(meta.page - 1) * meta.limit + 1}–
                {Math.min(meta.page * meta.limit, meta.total)} of {meta.total} users
              </span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Rows per page"
                className="h-8 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-2 text-[12px]"
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} / page
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-[12px] font-medium tabular-nums">
                Page {meta.page} of {meta.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="Move user to Recycle Bin?"
        message={
          deleteTarget
            ? `${deleteTarget.firstName} ${deleteTarget.lastName} (${deleteTarget.email}) will be soft-deleted, blocked from signing in, and retained in the Recycle Bin.`
            : ''
        }
        confirmLabel="Move to Recycle Bin"
        loading={deleteMutation.isPending}
      />

      <ConfirmModal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={() => bulkDeleteMutation.mutate(selectedIdList)}
        title="Move selected users to Recycle Bin?"
        message={`${selectedIdList.length} selected account(s) will be soft-deleted and unavailable for authentication until restored.`}
        confirmLabel="Delete Selected"
        loading={bulkDeleteMutation.isPending}
      />
    </div>
  );
}
