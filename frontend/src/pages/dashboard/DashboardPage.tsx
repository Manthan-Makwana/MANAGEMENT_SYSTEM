import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Settings,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  ArrowRight,
  Search,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { analyticsApi, usersApi } from '@/services/api';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { RoleBadge, StatusBadge } from '@/components/ui/Badge';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { formatDate, formatRelativeTime, getRoleName } from '@/utils/format';
import type { AccountStatus, MetricStat } from '@/types';
import { cn } from '@/utils/cn';

function Sparkline({ stat }: { stat: MetricStat }) {
  if (!stat.hasHistoricalData || stat.sparkline.length === 0) {
    return (
      <div className="flex h-[40px] items-end gap-[2px]" title="Insufficient historical data">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className="w-[6px] rounded-[2px] bg-[var(--border-strong)] opacity-50"
            style={{ height: '6px' }}
          />
        ))}
      </div>
    );
  }

  const max = Math.max(...stat.sparkline, 1);
  const opacities = [0.35, 0.5, 0.65, 0.82, 1];

  return (
    <div
      className="flex h-[40px] items-end gap-[2px]"
      aria-label="5-period historical trend"
    >
      {stat.sparkline.slice(0, 5).map((val, idx) => {
        const heightPx = Math.max(4, Math.round((val / max) * 40));
        return (
          <span
            key={idx}
            className="w-[6px] rounded-[2px] bg-[var(--accent)] transition-all duration-200"
            style={{
              height: `${heightPx}px`,
              opacity: opacities[idx] ?? 1,
            }}
            title={`Period ${idx + 1}: ${val}`}
          />
        );
      })}
    </div>
  );
}

const PIE_COLORS = ['#e8822a', '#f0a35e', '#b45309', '#71717a', '#52525b'];

export function DashboardPage() {
  const { user, hasPermission } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [recentSearch, setRecentSearch] = useState('');
  const [recentStatus, setRecentStatus] = useState<AccountStatus | ''>('');
  const [recentSortAsc, setRecentSortAsc] = useState(false);
  const [distributionMode, setDistributionMode] = useState<'role' | 'status'>('role');
  const [exporting, setExporting] = useState(false);

  const canViewAnalytics = hasPermission('analytics.read');
  const canCreateUsers = hasPermission('users.create');
  const canExportUsers = hasPermission('users.export');

  const {
    data: summaryRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['analytics', 'dashboard', range],
    queryFn: ({ signal }) => analyticsApi.dashboard(range, signal),
    enabled: canViewAnalytics,
  });

  const summary = summaryRes?.data;

  const handleExportReport = async () => {
    try {
      setExporting(true);
      const blob = await usersApi.exportFile('csv', {});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `usernex-overview-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: 'Report exported', description: 'User report downloaded as CSV.', type: 'success' });
    } catch (err) {
      toast({
        title: 'Export failed',
        description: (err as Error).message,
        type: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const filteredRecentUsers = useMemo(() => {
    if (!summary?.recentUsers) return [];
    const q = recentSearch.trim().toLowerCase();
    const list = summary.recentUsers.filter((u) => {
      if (recentStatus && u.status !== recentStatus) return false;
      if (!q) return true;
      return (
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.userId.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return recentSortAsc ? diff : -diff;
    });
  }, [summary?.recentUsers, recentSearch, recentStatus, recentSortAsc]);

  if (!canViewAnalytics) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
            {greeting}, {user?.firstName}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{todayFormatted}</p>
        </div>
        <Card padding="lg">
          <h2 className="text-[16px] font-semibold">Workspace Overview</h2>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            Your role ({getRoleName(user?.roleId)}) has standard workspace access. Manage your
            profile, active web sessions, and security settings from the sidebar.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button onClick={() => navigate('/profile')}>View My Profile</Button>
            <Button variant="secondary" onClick={() => navigate('/sessions')}>
              Manage Sessions
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const metricCards = summary
    ? [
        {
          label: 'TOTAL USERS',
          stat: summary.metrics.totalUsers,
          icon: <Users className="h-4 w-4 text-[var(--accent)]" />,
          compare: `vs previous ${range}`,
          to: '/users',
        },
        {
          label: 'ACTIVE USERS',
          stat: summary.metrics.activeUsers,
          icon: <UserCheck className="h-4 w-4 text-[var(--success)]" />,
          compare: `vs previous ${range}`,
          to: '/users?status=Active',
        },
        {
          label: 'NEW REGISTRATIONS',
          stat: summary.metrics.newRegistrations,
          icon: <UserPlus className="h-4 w-4 text-[var(--accent)]" />,
          compare: `in last ${range}`,
          to: '/users',
        },
        {
          label: 'SUSPENDED ACCOUNTS',
          stat: summary.metrics.suspendedAccounts,
          icon: <UserX className="h-4 w-4 text-[var(--danger)]" />,
          compare: `vs previous ${range}`,
          to: '/users?status=Suspended',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--text-primary)]">
            {greeting}, {user?.firstName}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
            {todayFormatted} · Live identity, access control, and security telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Dashboard date range"
            className="inline-flex rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-0.5"
          >
            {(['7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={cn(
                  'rounded-[6px] px-3 py-1.5 text-[12px] font-medium transition-colors',
                  range === r
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>

          {canExportUsers && (
            <Button
              variant="secondary"
              leftIcon={<Download className="h-4 w-4" />}
              loading={exporting}
              onClick={handleExportReport}
            >
              Export Report
            </Button>
          )}

          {canCreateUsers && (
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

      {isError ? (
        <ErrorState
          title="Unable to load dashboard analytics"
          message={(error as Error)?.message || 'Please check your connection and try again.'}
          onRetry={() => refetch()}
        />
      ) : isLoading || !summary ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-36 w-full rounded-[12px]" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Skeleton className="h-80 w-full rounded-[12px] lg:col-span-8" />
            <Skeleton className="h-80 w-full rounded-[12px] lg:col-span-4" />
          </div>
        </div>
      ) : (
        <>
          {/* 4 Metric Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metricCards.map((card) => {
              const pct = card.stat.changePercent;
              const isPositive = pct !== null && pct >= 0;
              return (
                <Link
                  key={card.label}
                  to={card.to}
                  className="group block rounded-[12px] border border-[var(--border-standard)] bg-[var(--bg-card)] p-5 transition-colors hover:border-[var(--accent)]/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-wider uppercase text-[var(--text-muted)]">
                      {card.label}
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-elevated)]">
                      {card.icon}
                    </span>
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[28px] font-bold leading-none tracking-tight text-[var(--text-primary)] tabular-nums">
                        {card.stat.value.toLocaleString()}
                      </p>
                      <div className="mt-2.5 flex items-center gap-1.5 text-[12px]">
                        {pct === null ? (
                          <span className="text-[var(--text-muted)]">No prior baseline</span>
                        ) : (
                          <>
                            <span
                              className={cn(
                                'inline-flex items-center font-semibold tabular-nums',
                                isPositive ? 'text-[var(--success)]' : 'text-[var(--danger)]',
                              )}
                            >
                              {isPositive ? (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowDownRight className="h-3.5 w-3.5" />
                              )}
                              {Math.abs(pct).toFixed(1)}%
                            </span>
                            <span className="text-[var(--text-muted)]">{card.compare}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <Sparkline stat={card.stat} />
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Rule-based Intelligent Insight Bar */}
          {summary.insights.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-3 text-[var(--text-primary)]">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
                  {summary.insights.map((insight) => (
                    <span key={insight.id} className="flex items-center gap-1.5">
                      <span>{insight.message}</span>
                      {insight.actionPath && (
                        <Link
                          to={insight.actionPath}
                          className="font-semibold text-[var(--accent-text)] hover:underline"
                        >
                          Review
                        </Link>
                      )}
                    </span>
                  ))}
                </div>
              </div>
              <Link
                to="/settings"
                aria-label="Configure system alert thresholds"
                title="Configure insight & security thresholds"
                className="rounded-[6px] p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          )}

          {/* 12-column Charts Section */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <CardHeader
                title="User Registration & Activity Trend"
                description={`Account registrations and sign-in activity over the last ${range}`}
                action={
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                    <Activity className="h-3.5 w-3.5 text-[var(--accent)]" /> Real-Time Activity
                  </span>
                }
              />
              {summary.activityTrend.length === 0 ? (
                <EmptyState
                  title="No trend activity yet"
                  description="Registrations and sign-in events will plot here automatically as users interact with the platform."
                  className="border-0 py-14"
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={summary.activityTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-standard)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        axisLine={{ stroke: 'var(--border-standard)' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'var(--accent-soft)' }}
                        contentStyle={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--border-strong)',
                          borderRadius: '8px',
                          fontSize: '12px',
                          color: 'var(--text-primary)',
                        }}
                        labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                        itemStyle={{ color: 'var(--text-primary)' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar
                        dataKey="registrations"
                        name="Registrations"
                        fill="#e8822a"
                        radius={[4, 4, 0, 0]}
                        barSize={16}
                      />
                      <Bar
                        dataKey="logins"
                        name="Login Activity"
                        fill="#f5b076"
                        radius={[4, 4, 0, 0]}
                        barSize={16}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader
                title="User Distribution"
                description="Breakdown by role and account status"
                action={
                  <div className="inline-flex rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-main)] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDistributionMode('role')}
                      className={cn(
                        'rounded-[4px] px-2 py-1 font-medium',
                        distributionMode === 'role'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'text-[var(--text-muted)]',
                      )}
                    >
                      Roles
                    </button>
                    <button
                      type="button"
                      onClick={() => setDistributionMode('status')}
                      className={cn(
                        'rounded-[4px] px-2 py-1 font-medium',
                        distributionMode === 'status'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'text-[var(--text-muted)]',
                      )}
                    >
                      Status
                    </button>
                  </div>
                }
              />

              {(() => {
                const chartData =
                  distributionMode === 'role'
                    ? summary.roleDistribution.map((r) => ({ name: r.name, value: r.count }))
                    : summary.statusDistribution.map((s) => ({ name: s.status, value: s.count }));

                if (chartData.length === 0) {
                  return (
                    <EmptyState
                      title="No user records"
                      description="Create users to inspect role and status distributions."
                      className="border-0 py-14"
                    />
                  );
                }

                return (
                  <div className="space-y-3">
                    <div className="h-52 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={52}
                            outerRadius={78}
                            paddingAngle={2}
                            stroke="var(--bg-card)"
                            strokeWidth={2}
                          >
                            {chartData.map((_, idx) => (
                              <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--border-strong)',
                              borderRadius: '8px',
                              fontSize: '12px',
                              color: 'var(--text-primary)',
                            }}
                            labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                            itemStyle={{ color: 'var(--text-primary)' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <ul className="space-y-1.5">
                      {chartData.map((entry, idx) => (
                        <li
                          key={entry.name}
                          className="flex items-center justify-between text-[12px]"
                        >
                          <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                            />
                            {entry.name}
                          </span>
                          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                            {entry.value}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}
            </Card>
          </div>

          {/* Recent Users Section */}
          <Card>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Recent Users
                </h2>
                <p className="text-[12px] text-[var(--text-muted)]">
                  Latest accounts added to your organization
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={recentSearch}
                    onChange={(e) => setRecentSearch(e.target.value)}
                    placeholder="Filter recent..."
                    aria-label="Filter recent users"
                    className="h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] pr-3 pl-8 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <select
                  value={recentStatus}
                  onChange={(e) => setRecentStatus(e.target.value as AccountStatus | '')}
                  aria-label="Filter recent users by status"
                  className="h-9 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] px-2.5 text-[12px] text-[var(--text-primary)]"
                >
                  <option value="">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Pending">Pending</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Locked">Locked</option>
                </select>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRecentSortAsc((p) => !p)}
                >
                  Joined: {recentSortAsc ? 'Oldest' : 'Newest'}
                </Button>
                <Link to="/users">
                  <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                    View All Users
                  </Button>
                </Link>
              </div>
            </div>

            {filteredRecentUsers.length === 0 ? (
              <EmptyState
                title="No matching recent users"
                description="No recently registered accounts matched your current filter."
                action={
                  canCreateUsers ? (
                    <Button size="sm" onClick={() => navigate('/users/new')}>
                      Create User
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-standard)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 pr-4">User</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Date Joined</th>
                      <th className="py-2.5 pl-4 text-right">Last Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-standard)]">
                    {filteredRecentUsers.map((u) => (
                      <tr
                        key={u._id}
                        onClick={() => navigate(`/users/${u._id}`)}
                        className="cursor-pointer transition-colors hover:bg-[var(--bg-elevated)]/60"
                      >
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            <Avatar
                              src={u.avatar}
                              firstName={u.firstName}
                              lastName={u.lastName}
                              size="sm"
                            />
                            <div>
                              <p className="font-medium text-[var(--text-primary)]">
                                {u.firstName} {u.lastName}
                              </p>
                              <p className="text-[12px] text-[var(--text-muted)]">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <RoleBadge name={getRoleName(u.roleId)} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={u.status} />
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)] tabular-nums">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="py-3 pl-4 text-right text-[var(--text-secondary)]">
                          {formatRelativeTime(u.lastLoginAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
