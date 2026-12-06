import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, CheckCircle2, Search, XCircle } from 'lucide-react';
import { auditApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import {
  EmptyState,
  ErrorState,
  PermissionDeniedBanner,
  TableSkeleton,
} from '@/components/ui/States';
import { formatDate } from '@/utils/format';

export function ActivityLogsPage() {
  const { hasPermission } = useAuth();
  const canRead = hasPermission('audit.read');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [actionFilter, setActionFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['audit-logs', page, debouncedSearch, actionFilter, outcomeFilter],
    queryFn: ({ signal }) =>
      auditApi.list(
        {
          page,
          limit: 20,
          search: debouncedSearch || undefined,
          action: actionFilter || undefined,
          outcome: outcomeFilter || undefined,
        },
        signal,
      ),
    enabled: canRead,
  });

  if (!canRead) {
    return (
      <PermissionDeniedBanner message="You need audit.read permission to inspect audit logs." />
    );
  }

  const logs = data?.data || [];
  const meta = data?.meta || { page: 1, limit: 20, total: 0, totalPages: 1 };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
            Activity Logs
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Immutable audit trail of authentication, authorization, and administrative actions.
          </p>
        </div>

        <div className="inline-flex rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`rounded-[6px] px-3 py-1.5 text-[12px] font-medium ${
              viewMode === 'table'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Audit Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`rounded-[6px] px-3 py-1.5 text-[12px] font-medium ${
              viewMode === 'timeline'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Timeline
          </button>
        </div>
      </div>

      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search event ID, action, or target..."
              aria-label="Search audit logs"
              className="h-10 sm:h-9 w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] pr-3 pl-9 text-[13px]"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by action"
            className="h-10 sm:h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] px-3 text-[13px] md:col-span-3"
          >
            <option value="">All Actions</option>
            <option value="LOGIN_SUCCESS">Login Success</option>
            <option value="LOGIN_FAILURE">Login Failure</option>
            <option value="LOGOUT">Logout</option>
            <option value="USER_CREATED">User Created</option>
            <option value="USER_UPDATED">User Updated</option>
            <option value="USER_DELETED">User Deleted</option>
            <option value="USER_RESTORED">User Restored</option>
            <option value="ROLE_CHANGED">Role Changed</option>
            <option value="SESSION_REVOKED">Session Revoked</option>
            <option value="PASSWORD_CHANGED">Password Changed</option>
          </select>

          <select
            value={outcomeFilter}
            onChange={(e) => {
              setOutcomeFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by outcome"
            className="h-10 sm:h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] px-3 text-[13px] md:col-span-3"
          >
            <option value="">All Outcomes</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
          </select>
        </div>
      </Card>

      {isError ? (
        <ErrorState
          title="Unable to load audit logs"
          message={(error as Error)?.message || 'Server error'}
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Card padding="none">
          <TableSkeleton rows={6} cols={5} />
        </Card>
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No audit events found"
          description="System actions and authentication events will appear here."
        />
      ) : viewMode === 'timeline' ? (
        <Card>
          <ol className="relative space-y-5 border-l border-[var(--border-strong)] pl-5">
            {logs.map((log) => {
              const actorName =
                log.actorId && typeof log.actorId === 'object'
                  ? `${log.actorId.firstName} ${log.actorId.lastName}`
                  : 'System / Anonymous';
              return (
                <li key={log._id} className="relative">
                  <span
                    className={`absolute -left-[25px] top-1 flex h-3 w-3 rounded-full ${
                      log.outcome === 'success' ? 'bg-[var(--success)]' : 'bg-[var(--danger)]'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                      {log.action}{' '}
                      <span className="font-normal text-[var(--text-muted)]">
                        ({log.targetType})
                      </span>
                    </p>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {formatDate(log.createdAt, true)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    Actor: {actorName} · Event ID:{' '}
                    <span className="font-mono">{log.eventId}</span>
                  </p>
                </li>
              );
            })}
          </ol>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border-standard)] bg-[var(--bg-elevated)]/40 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="px-4 py-3">Event ID</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-4 py-3 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-standard)]">
                {logs.map((log) => {
                  const actor =
                    log.actorId && typeof log.actorId === 'object'
                      ? `${log.actorId.firstName} ${log.actorId.lastName}`
                      : 'System / Unauthenticated';
                  return (
                    <tr key={log._id} className="hover:bg-[var(--bg-elevated)]/50">
                      <td className="px-4 py-3 font-mono text-[12px] text-[var(--text-muted)]">
                        {log.eventId}
                      </td>
                      <td className="px-4 py-3 font-medium">{actor}</td>
                      <td className="px-4 py-3 font-mono text-[12px]">{log.action}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {log.targetType}
                        {log.targetId ? ` (${log.targetId.slice(-6)})` : ''}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            log.outcome === 'success'
                              ? 'bg-[var(--success-soft)] text-[var(--success)]'
                              : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                          }`}
                        >
                          {log.outcome === 'success' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {log.outcome}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-[var(--text-secondary)] tabular-nums">
                        {formatDate(log.createdAt, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[var(--text-muted)] tabular-nums">
            Page {meta.page} of {meta.totalPages} ({meta.total} events)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
