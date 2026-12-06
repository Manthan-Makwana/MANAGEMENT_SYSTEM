import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { analyticsApi, usersApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, PermissionDeniedBanner, Skeleton } from '@/components/ui/States';
import { cn } from '@/utils/cn';

const COLORS = ['#e8822a', '#4ade80', '#fbbf24', '#f87171', '#999999'];

export function AnalyticsPage() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const [range, setRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');
  const [exporting, setExporting] = useState(false);

  const canRead = hasPermission('analytics.read');
  const canExport = hasPermission('users.export');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['analytics', 'reports', range],
    queryFn: ({ signal }) => analyticsApi.reports(range, signal),
    enabled: canRead,
  });

  const handleExport = async (format: 'csv' | 'xlsx') => {
    try {
      setExporting(true);
      const blob = await usersApi.exportFile(format, {});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `usernex-analytics-users-${range}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: `Exported ${format.toUpperCase()} report`, type: 'success' });
    } catch (err) {
      toast({ title: 'Export failed', description: (err as Error).message, type: 'error' });
    } finally {
      setExporting(false);
    }
  };

  if (!canRead) {
    return (
      <PermissionDeniedBanner message="You need analytics.read permission to view analytics and reports." />
    );
  }

  const report = data?.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
            Reports &amp; Analytics
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            Organization-wide user growth, authentication activity, and account lifecycle insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-0.5">
            {(['7d', '30d', '90d', '1y'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={cn(
                  'rounded-[6px] px-3 py-1.5 text-[12px] font-medium',
                  range === r
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>

          {canExport && (
            <Button
              variant="secondary"
              size="sm"
              loading={exporting}
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => handleExport('xlsx')}
            >
              Export XLSX
            </Button>
          )}
        </div>
      </div>

      {isError ? (
        <ErrorState
          title="Unable to compute analytics"
          message={(error as Error)?.message || 'Analytics query failed.'}
          onRetry={() => refetch()}
        />
      ) : isLoading || !report ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 rounded-[12px]" />
          <Skeleton className="h-80 rounded-[12px]" />
        </div>
      ) : (
        <>
          {/* Lifecycle summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Active', val: report.lifecycleSummary.activeCount },
              { label: 'Inactive', val: report.lifecycleSummary.inactiveCount },
              { label: 'Pending', val: report.lifecycleSummary.pendingCount },
              { label: 'Suspended', val: report.lifecycleSummary.suspendedCount },
              { label: 'Locked', val: report.lifecycleSummary.lockedCount },
              { label: 'Soft Deleted', val: report.lifecycleSummary.deletedCount },
            ].map((item) => (
              <Card key={item.label} padding="sm">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {item.label}
                </span>
                <p className="mt-1 text-[24px] font-bold tabular-nums">{item.val}</p>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="User Growth"
                description="Cumulative and newly registered accounts over selected window"
              />
              {report.userGrowth.length === 0 ? (
                <EmptyState
                  title="No growth data"
                  description="No user registration records found in this range."
                  className="border-0 py-12"
                />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={report.userGrowth}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-standard)" vertical={false} />
                      <XAxis dataKey="period" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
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
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Line
                        type="monotone"
                        dataKey="newUsers"
                        name="New Users"
                        stroke="#e8822a"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="totalUsers"
                        name="Cumulative Users"
                        stroke="#4ade80"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Authentication Activity"
                description="Successful vs failed login attempts from audit logs"
              />
              {report.loginActivity.length === 0 ? (
                <EmptyState
                  title="No login events"
                  description="Sign-in activity will display here once recorded."
                  className="border-0 py-12"
                />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.loginActivity}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-standard)" vertical={false} />
                      <XAxis dataKey="period" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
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
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey="success" name="Success" fill="#e8822a" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="failed" name="Failed" fill="#f87171" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Department Distribution" description="Active accounts by department" />
              {report.departmentDistribution.length === 0 ? (
                <EmptyState
                  title="No departments assigned"
                  description="Assign departments to users to inspect breakdown."
                  className="border-0 py-12"
                />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.departmentDistribution} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-standard)" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="department"
                        width={110}
                        tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                      />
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
                      <Bar dataKey="count" name="Users" fill="#e8822a" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Role & Status Breakdown" description="Active user count per role" />
              {report.roleDistribution.length === 0 ? (
                <EmptyState
                  title="No role distribution"
                  description="Create users to inspect role allocation."
                  className="border-0 py-12"
                />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={report.roleDistribution}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={2}
                        stroke="var(--bg-card)"
                        strokeWidth={2}
                      >
                        {report.roleDistribution.map((_, idx) => (
                          <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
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
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
