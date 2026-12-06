import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { AuditLog } from '../models/AuditLog.js';
import { Session } from '../models/Session.js';

function getDaysForRange(range: string): number {
  if (range === '7d') return 7;
  if (range === '90d') return 90;
  if (range === '1y') return 365;
  return 30;
}

function calcChangePercent(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? null : 100;
  }
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export async function getDashboardSummary(range: '7d' | '30d' | '90d') {
  const days = getDaysForRange(range);
  const now = new Date();
  const periodStart = new Date(now.getTime() - days * 86_400_000);
  const prevStart = new Date(periodStart.getTime() - days * 86_400_000);

  const [
    totalUsers,
    prevTotalUsers,
    activeUsers,
    newRegistrations,
    prevRegistrations,
    suspendedAccounts,
    pendingAccounts,
    inactiveAccounts,
    failedLogins24h,
    recentUsers,
    statusAgg,
    roleAgg,
    rolesList,
  ] = await Promise.all([
    User.countDocuments({ deletedAt: null }),
    User.countDocuments({ deletedAt: null, createdAt: { $lt: periodStart } }),
    User.countDocuments({ deletedAt: null, status: 'Active' }),
    User.countDocuments({ deletedAt: null, createdAt: { $gte: periodStart } }),
    User.countDocuments({
      deletedAt: null,
      createdAt: { $gte: prevStart, $lt: periodStart },
    }),
    User.countDocuments({ deletedAt: null, status: 'Suspended' }),
    User.countDocuments({ deletedAt: null, status: 'Pending' }),
    User.countDocuments({ deletedAt: null, status: 'Inactive' }),
    AuditLog.countDocuments({
      action: 'LOGIN_FAILURE',
      createdAt: { $gte: new Date(now.getTime() - 86_400_000) },
    }),
    User.find({ deletedAt: null })
      .populate('roleId', 'name')
      .sort({ createdAt: -1 })
      .limit(8),
    User.aggregate<{ _id: string; count: number }>([
      { $match: { deletedAt: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    User.aggregate<{ _id: string; count: number }>([
      { $match: { deletedAt: null } },
      { $group: { _id: '$roleId', count: { $sum: 1 } } },
    ]),
    Role.find().select('_id name'),
  ]);

  // 5-bucket sparkline from actual historical buckets over the selected window
  const bucketMs = (now.getTime() - periodStart.getTime()) / 5;
  const regSparkline: number[] = [];
  const totalSparkline: number[] = [];
  const activeSparkline: number[] = [];
  const suspendedSparkline: number[] = [];

  for (let i = 0; i < 5; i++) {
    const bStart = new Date(periodStart.getTime() + i * bucketMs);
    const bEnd = new Date(periodStart.getTime() + (i + 1) * bucketMs);

    const [regBucket, totalUntilBucket, activeUntilBucket, suspendedUntilBucket] =
      await Promise.all([
        User.countDocuments({
          deletedAt: null,
          createdAt: { $gte: bStart, $lte: bEnd },
        }),
        User.countDocuments({
          deletedAt: null,
          createdAt: { $lte: bEnd },
        }),
        User.countDocuments({
          deletedAt: null,
          status: 'Active',
          createdAt: { $lte: bEnd },
        }),
        User.countDocuments({
          deletedAt: null,
          status: 'Suspended',
          createdAt: { $lte: bEnd },
        }),
      ]);

    regSparkline.push(regBucket);
    totalSparkline.push(totalUntilBucket);
    activeSparkline.push(activeUntilBucket);
    suspendedSparkline.push(suspendedUntilBucket);
  }

  // Activity trend grouped into 6-10 intervals depending on range
  const intervalCount = range === '7d' ? 7 : range === '30d' ? 6 : 6;
  const intervalMs = (now.getTime() - periodStart.getTime()) / intervalCount;
  const activityTrend: { label: string; registrations: number; logins: number }[] = [];

  for (let i = 0; i < intervalCount; i++) {
    const start = new Date(periodStart.getTime() + i * intervalMs);
    const end = new Date(periodStart.getTime() + (i + 1) * intervalMs);
    const [regs, logins] = await Promise.all([
      User.countDocuments({ deletedAt: null, createdAt: { $gte: start, $lte: end } }),
      AuditLog.countDocuments({
        action: 'LOGIN_SUCCESS',
        createdAt: { $gte: start, $lte: end },
      }),
    ]);

    const label = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(end);

    activityTrend.push({ label, registrations: regs, logins });
  }

  const roleMap = new Map(rolesList.map((r) => [r._id.toString(), r.name]));
  const roleDistribution = roleAgg.map((r) => ({
    name: roleMap.get(String(r._id)) || 'Unassigned',
    count: r.count,
  }));

  const statusDistribution = statusAgg.map((s) => ({
    status: s._id,
    count: s.count,
  }));

  // Rule-based operational insights from real database counts
  const insights: {
    id: string;
    severity: 'info' | 'warning' | 'danger';
    message: string;
    actionPath?: string;
  }[] = [];

  if (failedLogins24h > 0) {
    insights.push({
      id: 'failed-logins',
      severity: failedLogins24h >= 5 ? 'danger' : 'warning',
      message: `${failedLogins24h} failed login attempt(s) recorded in the last 24 hours.`,
      actionPath: '/security',
    });
  }
  if (pendingAccounts > 0) {
    insights.push({
      id: 'pending-accounts',
      severity: 'info',
      message: `${pendingAccounts} account(s) are currently Pending activation.`,
      actionPath: '/users?status=Pending',
    });
  }
  if (inactiveAccounts > 0) {
    insights.push({
      id: 'inactive-accounts',
      severity: 'info',
      message: `${inactiveAccounts} inactive user account(s) exist in the directory.`,
      actionPath: '/users?status=Inactive',
    });
  }
  if (suspendedAccounts > 0) {
    insights.push({
      id: 'suspended-accounts',
      severity: 'warning',
      message: `${suspendedAccounts} suspended account(s) require administrator review.`,
      actionPath: '/users?status=Suspended',
    });
  }
  if (insights.length === 0) {
    insights.push({
      id: 'healthy',
      severity: 'info',
      message: `${totalUsers} total active/managed accounts recorded with zero pending security alerts in the past 24 hours.`,
    });
  }

  return {
    range,
    metrics: {
      totalUsers: {
        value: totalUsers,
        changePercent: calcChangePercent(totalUsers, prevTotalUsers),
        sparkline: totalSparkline,
        hasHistoricalData: totalSparkline.some((v) => v > 0),
      },
      activeUsers: {
        value: activeUsers,
        changePercent: calcChangePercent(activeUsers, prevTotalUsers),
        sparkline: activeSparkline,
        hasHistoricalData: activeSparkline.some((v) => v > 0),
      },
      newRegistrations: {
        value: newRegistrations,
        changePercent: calcChangePercent(newRegistrations, prevRegistrations),
        sparkline: regSparkline,
        hasHistoricalData: regSparkline.some((v) => v > 0),
      },
      suspendedAccounts: {
        value: suspendedAccounts,
        changePercent: null,
        sparkline: suspendedSparkline,
        hasHistoricalData: suspendedSparkline.some((v) => v > 0),
      },
    },
    activityTrend,
    roleDistribution,
    statusDistribution,
    insights,
    recentUsers,
  };
}

export async function getAnalyticsReport(range: '7d' | '30d' | '90d' | '1y') {
  const days = getDaysForRange(range);
  const now = new Date();
  const start = new Date(now.getTime() - days * 86_400_000);
  const buckets = 6;
  const stepMs = (now.getTime() - start.getTime()) / buckets;

  const userGrowth: { period: string; totalUsers: number; newUsers: number }[] = [];
  const loginActivity: { period: string; success: number; failed: number }[] = [];

  for (let i = 0; i < buckets; i++) {
    const bStart = new Date(start.getTime() + i * stepMs);
    const bEnd = new Date(start.getTime() + (i + 1) * stepMs);
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(bEnd);

    const [newUsers, totalUsers, successLogins, failedLogins] = await Promise.all([
      User.countDocuments({ deletedAt: null, createdAt: { $gte: bStart, $lte: bEnd } }),
      User.countDocuments({ deletedAt: null, createdAt: { $lte: bEnd } }),
      AuditLog.countDocuments({ action: 'LOGIN_SUCCESS', createdAt: { $gte: bStart, $lte: bEnd } }),
      AuditLog.countDocuments({ action: 'LOGIN_FAILURE', createdAt: { $gte: bStart, $lte: bEnd } }),
    ]);

    userGrowth.push({ period: label, totalUsers, newUsers });
    loginActivity.push({ period: label, success: successLogins, failed: failedLogins });
  }

  const [roles, roleAgg, statusAgg, deptAgg, counts] = await Promise.all([
    Role.find().select('_id name'),
    User.aggregate<{ _id: string; count: number }>([
      { $match: { deletedAt: null } },
      { $group: { _id: '$roleId', count: { $sum: 1 } } },
    ]),
    User.aggregate<{ _id: string; count: number }>([
      { $match: { deletedAt: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    User.aggregate<{ _id: string; count: number }>([
      { $match: { deletedAt: null, department: { $nin: ['', null] } } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    Promise.all([
      User.countDocuments({ deletedAt: null, status: 'Active' }),
      User.countDocuments({ deletedAt: null, status: 'Inactive' }),
      User.countDocuments({ deletedAt: null, status: 'Pending' }),
      User.countDocuments({ deletedAt: null, status: 'Suspended' }),
      User.countDocuments({ deletedAt: null, status: 'Locked' }),
      User.countDocuments({ deletedAt: { $ne: null } }),
    ]),
  ]);

  const roleMap = new Map(roles.map((r) => [r._id.toString(), r.name]));

  return {
    range,
    userGrowth,
    loginActivity,
    roleDistribution: roleAgg.map((r) => ({
      name: roleMap.get(String(r._id)) || 'Unassigned',
      count: r.count,
    })),
    statusDistribution: statusAgg.map((s) => ({ status: s._id, count: s.count })),
    departmentDistribution: deptAgg.map((d) => ({ department: d._id, count: d.count })),
    lifecycleSummary: {
      activeCount: counts[0],
      inactiveCount: counts[1],
      pendingCount: counts[2],
      suspendedCount: counts[3],
      lockedCount: counts[4],
      deletedCount: counts[5],
    },
  };
}

export async function getSecuritySummary() {
  const now = new Date();
  const h24 = new Date(now.getTime() - 86_400_000);
  const d7 = new Date(now.getTime() - 7 * 86_400_000);

  const [
    failedLogins24h,
    lockedAccounts,
    suspendedAccounts,
    activeSessionsCount,
    passwordResets7d,
    recentSecurityEvents,
  ] = await Promise.all([
    AuditLog.countDocuments({ action: 'LOGIN_FAILURE', createdAt: { $gte: h24 } }),
    User.find({ deletedAt: null, status: 'Locked' }).sort({ updatedAt: -1 }).limit(25),
    User.find({ deletedAt: null, status: 'Suspended' }).sort({ updatedAt: -1 }).limit(25),
    Session.countDocuments({ revokedAt: null, expiresAt: { $gt: now } }),
    AuditLog.countDocuments({
      action: { $in: ['PASSWORD_RESET_REQUESTED', 'PASSWORD_RESET_COMPLETED'] },
      createdAt: { $gte: d7 },
    }),
    AuditLog.find({
      action: {
        $in: [
          'LOGIN_FAILURE',
          'LOGIN_SUCCESS',
          'ACCOUNT_SUSPENDED',
          'ACCOUNT_UNLOCKED',
          'ROLE_CHANGED',
          'SESSION_REVOKED',
          'PASSWORD_RESET_REQUESTED',
          'PASSWORD_RESET_COMPLETED',
        ],
      },
    })
      .sort({ createdAt: -1 })
      .limit(20),
  ]);

  return {
    failedLogins24h,
    lockedAccountsCount: lockedAccounts.length,
    suspendedAccountsCount: suspendedAccounts.length,
    activeSessionsCount,
    passwordResets7d,
    lockedAccounts,
    suspendedAccounts,
    recentSecurityEvents,
  };
}
