import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronRight,
  Laptop,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shield,
  Sun,
  UserCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { notificationsApi } from '@/services/api';
import { Avatar } from '@/components/ui/Avatar';
import { getRoleName } from '@/utils/format';

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Overview',
  users: 'All Users',
  new: 'New',
  edit: 'Edit',
  groups: 'User Groups',
  roles: 'Roles & Permissions',
  analytics: 'Analytics',
  'activity-logs': 'Activity Logs',
  sessions: 'Active Sessions',
  security: 'Security Center',
  trash: 'Recycle Bin',
  notifications: 'Notifications',
  'import-export': 'Import & Export',
  profile: 'Profile',
  settings: 'Settings',
  'api-docs': 'API Documentation',
};

export function Header({
  collapsed,
  onToggleCollapse,
  onOpenMobileMenu,
  onOpenCommandPalette,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenMobileMenu: () => void;
  onOpenCommandPalette: () => void;
}) {
  const { user, logout } = useAuth();
  const { resolvedTheme, cycleTheme, theme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: notifData } = useQuery({
    queryKey: ['notifications', 'header-count'],
    queryFn: ({ signal }) => notificationsApi.list({ filter: 'unread' }, signal),
    enabled: Boolean(user),
    refetchInterval: 30000,
    retry: false,
  });

  const unreadCount = notifData?.data?.unreadCount ?? 0;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const segments = location.pathname.split('/').filter(Boolean);

  const breadcrumbs = segments.map((seg, idx) => {
    const path = `/${segments.slice(0, idx + 1).join('/')}`;
    const label = ROUTE_LABELS[seg] || (seg.length > 16 ? `${seg.slice(0, 8)}...` : seg);
    return { path, label };
  });

  const themeIcon =
    theme === 'system' ? (
      <Laptop className="h-4 w-4" />
    ) : resolvedTheme === 'dark' ? (
      <Moon className="h-4 w-4" />
    ) : (
      <Sun className="h-4 w-4" />
    );

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-standard)] bg-[var(--bg-card)]/95 px-3 backdrop-blur-sm sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden h-9 w-9 items-center justify-center rounded-[8px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] lg:inline-flex"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>

        <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-[13px] sm:flex">
          <Link
            to="/dashboard"
            className="font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          >
            UserNex
          </Link>
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            return (
              <span key={crumb.path} className="flex min-w-0 items-center gap-1">
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                {isLast ? (
                  <span className="truncate font-semibold text-[var(--text-primary)]">
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    to={crumb.path}
                    className="truncate text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                  >
                    {crumb.label}
                  </Link>
                )}
              </span>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Open global search and command palette"
          className="flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-main)] px-2.5 text-[12px] text-[var(--text-muted)] transition-colors hover:border-[var(--accent)]/50 hover:text-[var(--text-primary)] sm:w-56 md:w-64"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden flex-1 truncate text-left sm:inline">Search or jump to...</span>
          <kbd className="hidden rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium sm:inline">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => navigate('/notifications')}
          aria-label={`Notifications (${unreadCount} unread)`}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-main)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-[var(--accent-fg)] tabular-nums">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={cycleTheme}
          title={`Theme: ${theme} (click to cycle)`}
          aria-label={`Switch theme (current: ${theme})`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-main)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          {themeIcon}
        </button>

        {user && (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Account menu"
              className="flex items-center gap-2 rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-main)] p-1 pr-2 transition-colors hover:bg-[var(--bg-elevated)]"
            >
              <Avatar
                src={user.avatar}
                firstName={user.firstName}
                lastName={user.lastName}
                size="sm"
              />
              <span className="hidden max-w-[120px] truncate text-[12px] font-medium text-[var(--text-primary)] md:inline">
                {user.firstName} {user.lastName}
              </span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-1.5"
              >
                <div className="border-b border-[var(--border-standard)] px-2.5 py-2">
                  <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-muted)]">{user.email}</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                    {getRoleName(user.roleId)}
                  </p>
                </div>
                <div className="py-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    <UserCircle className="h-4 w-4" /> My Profile
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/sessions');
                    }}
                    className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    <Shield className="h-4 w-4" /> Active Sessions
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    <Settings className="h-4 w-4" /> Settings
                  </button>
                </div>
                <div className="border-t border-[var(--border-standard)] pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      setMenuOpen(false);
                      await logout();
                      navigate('/login');
                    }}
                    className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-[13px] text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
