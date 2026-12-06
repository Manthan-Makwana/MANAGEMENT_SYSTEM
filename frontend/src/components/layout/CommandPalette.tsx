import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  FileSpreadsheet,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Laptop,
  Moon,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Trash2,
  UserCircle,
  UserPlus,
  Users,
  Bell,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useDebounce } from '@/hooks/useDebounce';
import { systemApi } from '@/services/api';
import type { PermissionKey, User } from '@/types';
import { cn } from '@/utils/cn';
import { Avatar } from '@/components/ui/Avatar';

interface CommandItem {
  id: string;
  label: string;
  subtitle?: string;
  group: string;
  icon: React.ReactNode;
  permission?: PermissionKey;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { setTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [userResults, setUserResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);

  const debouncedQuery = useDebounce(query, 220);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setUserResults([]);
      setSelectedIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !debouncedQuery.trim() || !hasPermission('users.read')) {
      setUserResults([]);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    systemApi
      .searchGlobal(debouncedQuery.trim(), controller.signal)
      .then((res) => {
        setUserResults(res.data?.users || []);
      })
      .catch(() => {
        setUserResults([]);
      })
      .finally(() => setSearching(false));

    return () => controller.abort();
  }, [open, debouncedQuery, hasPermission]);

  const staticItems: CommandItem[] = useMemo(() => {
    const items: CommandItem[] = [
      {
        id: 'nav-dashboard',
        label: 'Overview Dashboard',
        subtitle: 'System metrics and trends',
        group: 'Navigation',
        icon: <LayoutDashboard className="h-4 w-4" />,
        action: () => navigate('/dashboard'),
      },
      {
        id: 'nav-users',
        label: 'All Users',
        subtitle: 'Directory and account management',
        group: 'Navigation',
        icon: <Users className="h-4 w-4" />,
        permission: 'users.read',
        action: () => navigate('/users'),
      },
      {
        id: 'act-create-user',
        label: 'Create New User',
        subtitle: 'Provision a new account',
        group: 'Quick Actions',
        icon: <UserPlus className="h-4 w-4" />,
        permission: 'users.create',
        action: () => navigate('/users/new'),
      },
      {
        id: 'nav-groups',
        label: 'User Groups',
        subtitle: 'Departments and teams',
        group: 'Navigation',
        icon: <FolderKanban className="h-4 w-4" />,
        permission: 'groups.read',
        action: () => navigate('/groups'),
      },
      {
        id: 'nav-roles',
        label: 'Roles & Permissions',
        subtitle: 'Role access & permission matrix',
        group: 'Navigation',
        icon: <KeyRound className="h-4 w-4" />,
        permission: 'roles.read',
        action: () => navigate('/roles'),
      },
      {
        id: 'nav-analytics',
        label: 'Analytics & Reports',
        subtitle: 'Growth and lifecycle metrics',
        group: 'Navigation',
        icon: <BarChart3 className="h-4 w-4" />,
        permission: 'analytics.read',
        action: () => navigate('/analytics'),
      },
      {
        id: 'nav-audit',
        label: 'Activity Logs',
        subtitle: 'Security & administrative audit trail',
        group: 'Security',
        icon: <Activity className="h-4 w-4" />,
        permission: 'audit.read',
        action: () => navigate('/activity-logs'),
      },
      {
        id: 'nav-sessions',
        label: 'Active Sessions',
        subtitle: 'Review and revoke authenticated sessions',
        group: 'Security',
        icon: <Shield className="h-4 w-4" />,
        action: () => navigate('/sessions'),
      },
      {
        id: 'nav-security',
        label: 'Security Center',
        subtitle: 'Lockouts, failed logins, and threats',
        group: 'Security',
        icon: <ShieldCheck className="h-4 w-4" />,
        permission: 'audit.read',
        action: () => navigate('/security'),
      },
      {
        id: 'nav-trash',
        label: 'Recycle Bin',
        subtitle: 'Restore or purge deleted accounts',
        group: 'Administration',
        icon: <Trash2 className="h-4 w-4" />,
        permission: 'users.restore',
        action: () => navigate('/trash'),
      },
      {
        id: 'nav-notifications',
        label: 'Notifications',
        subtitle: 'System and security alerts',
        group: 'Administration',
        icon: <Bell className="h-4 w-4" />,
        action: () => navigate('/notifications'),
      },
      {
        id: 'nav-import-export',
        label: 'Import & Export',
        subtitle: 'CSV & XLSX batch user operations',
        group: 'Administration',
        icon: <FileSpreadsheet className="h-4 w-4" />,
        permission: 'users.create',
        action: () => navigate('/import-export'),
      },
      {
        id: 'nav-profile',
        label: 'My Profile',
        subtitle: 'View and update your account',
        group: 'Account',
        icon: <UserCircle className="h-4 w-4" />,
        action: () => navigate('/profile'),
      },
      {
        id: 'nav-settings',
        label: 'Settings',
        subtitle: 'Preferences and security policies',
        group: 'Account',
        icon: <Settings className="h-4 w-4" />,
        action: () => navigate('/settings'),
      },
      {
        id: 'theme-dark',
        label: 'Switch to Dark Theme',
        group: 'Theme',
        icon: <Moon className="h-4 w-4" />,
        action: () => setTheme('dark'),
      },
      {
        id: 'theme-light',
        label: 'Switch to Light Theme',
        group: 'Theme',
        icon: <Sun className="h-4 w-4" />,
        action: () => setTheme('light'),
      },
      {
        id: 'theme-system',
        label: 'Use System Theme',
        group: 'Theme',
        icon: <Laptop className="h-4 w-4" />,
        action: () => setTheme('system'),
      },
    ];

    return items.filter((item) => !item.permission || hasPermission(item.permission));
  }, [hasPermission, navigate, setTheme]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedStatic = q
      ? staticItems.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
            item.group.toLowerCase().includes(q),
        )
      : staticItems;

    const mappedUsers: CommandItem[] = userResults.map((u) => ({
      id: `user-${u._id}`,
      label: `${u.firstName} ${u.lastName}`,
      subtitle: `${u.email} • ${u.userId}`,
      group: 'Matching Users',
      icon: <Avatar src={u.avatar} firstName={u.firstName} lastName={u.lastName} size="sm" />,
      action: () => navigate(`/users/${u._id}`),
    }));

    return [...mappedUsers, ...matchedStatic];
  }, [query, staticItems, userResults, navigate]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredItems.length]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filteredItems.length ? (prev + 1) % filteredItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filteredItems.length ? (prev - 1 + filteredItems.length) % filteredItems.length : 0,
      );
    } else if (e.key === 'Enter' && filteredItems[selectedIndex]) {
      e.preventDefault();
      filteredItems[selectedIndex].action();
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20 sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-label="Global command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65"
          />
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            onKeyDown={handleKeyDown}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-card)]"
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--border-standard)] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search users, pages, actions, or themes..."
                aria-label="Command palette search"
                className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {searching && (
                <div className="px-3 py-2 text-[12px] text-[var(--text-muted)]">
                  Searching authorized records...
                </div>
              )}
              {filteredItems.length === 0 ? (
                <div className="px-4 py-8 text-center text-[13px] text-[var(--text-muted)]">
                  No matching commands or authorized users found.
                </div>
              ) : (
                <ul role="listbox" className="space-y-0.5">
                  {filteredItems.map((item, idx) => {
                    const active = idx === selectedIndex;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          onClick={() => {
                            item.action();
                            onClose();
                          }}
                          className={cn(
                            'flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-left transition-colors',
                            active
                              ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]',
                          )}
                        >
                          <span
                            className={cn(
                              'shrink-0',
                              active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]',
                            )}
                          >
                            {item.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                              {item.label}
                            </div>
                            {item.subtitle && (
                              <div className="truncate text-[11px] text-[var(--text-muted)]">
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            {item.group}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-standard)] bg-[var(--bg-elevated)]/50 px-4 py-2 text-[11px] text-[var(--text-muted)]">
              <span>Use ↑↓ to navigate, Enter to select</span>
              <span>UserNex Command</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
