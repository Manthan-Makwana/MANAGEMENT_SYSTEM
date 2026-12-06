import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  FileSpreadsheet,
  FolderKanban,
  HelpCircle,
  KeyRound,
  Laptop,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Logo } from '@/components/ui/Logo';
import { Avatar } from '@/components/ui/Avatar';
import { RoleBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import type { PermissionKey } from '@/types';
import { cn } from '@/utils/cn';
import { getRoleName } from '@/utils/format';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  permission?: PermissionKey;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Overview', to: '/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
      { label: 'All Users', to: '/users', icon: <Users className="h-4 w-4" />, permission: 'users.read' },
      { label: 'User Groups', to: '/groups', icon: <FolderKanban className="h-4 w-4" />, permission: 'groups.read' },
      { label: 'Roles & Permissions', to: '/roles', icon: <KeyRound className="h-4 w-4" />, permission: 'roles.read' },
      { label: 'Analytics', to: '/analytics', icon: <BarChart3 className="h-4 w-4" />, permission: 'analytics.read' },
    ],
  },
  {
    title: 'Security',
    items: [
      { label: 'Activity Logs', to: '/activity-logs', icon: <Activity className="h-4 w-4" />, permission: 'audit.read' },
      { label: 'Active Sessions', to: '/sessions', icon: <Shield className="h-4 w-4" /> },
      { label: 'Security Center', to: '/security', icon: <ShieldCheck className="h-4 w-4" />, permission: 'audit.read' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Recycle Bin', to: '/trash', icon: <Trash2 className="h-4 w-4" />, permission: 'users.restore' },
      { label: 'Notifications', to: '/notifications', icon: <Bell className="h-4 w-4" /> },
      { label: 'Import & Export', to: '/import-export', icon: <FileSpreadsheet className="h-4 w-4" />, permission: 'users.create' },
      { label: 'Settings', to: '/settings', icon: <Settings className="h-4 w-4" /> },
    ],
  },
];

export function Sidebar({
  collapsed,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { user, hasPermission, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [helpOpen, setHelpOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavContent = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-[var(--bg-sidebar)] text-[var(--text-primary)]">
        <div
          className={cn(
            'flex h-14 shrink-0 items-center border-b border-[var(--border-standard)] px-4',
            isCompact ? 'justify-center px-2' : 'justify-between',
          )}
        >
          <NavLink to="/dashboard" onClick={onCloseMobile} className="focus:outline-none">
            <Logo collapsed={isCompact} />
          </NavLink>
          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav
          aria-label="Primary sidebar navigation"
          className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
        >
          {NAV_SECTIONS.map((section) => {
            const visibleItems = section.items.filter(
              (item) => !item.permission || hasPermission(item.permission),
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.title}>
                {!isCompact && (
                  <div className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider uppercase text-[var(--text-muted)]">
                    {section.title}
                  </div>
                )}
                <ul className="space-y-0.5">
                  {visibleItems.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        onClick={onCloseMobile}
                        title={isCompact ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group relative flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] font-medium transition-colors duration-150',
                            isCompact && 'justify-center px-2',
                            isActive
                              ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span
                              className={cn(
                                'shrink-0 transition-colors',
                                isActive
                                  ? 'text-[var(--accent)]'
                                  : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]',
                              )}
                            >
                              {item.icon}
                            </span>
                            {!isCompact && <span className="truncate">{item.label}</span>}
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-2 border-t border-[var(--border-standard)] p-2.5">
          {!isCompact ? (
            <div className="grid grid-cols-3 gap-1 rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-main)] p-1">
              {(
                [
                  { mode: 'dark', icon: <Moon className="h-3.5 w-3.5" />, label: 'Dark' },
                  { mode: 'light', icon: <Sun className="h-3.5 w-3.5" />, label: 'Light' },
                  { mode: 'system', icon: <Laptop className="h-3.5 w-3.5" />, label: 'System' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.mode}
                  type="button"
                  onClick={() => setTheme(opt.mode)}
                  aria-label={`${opt.label} theme`}
                  className={cn(
                    'flex items-center justify-center gap-1 rounded-[6px] py-1.5 text-[11px] font-medium transition-colors',
                    theme === opt.mode
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Toggle theme"
              aria-label="Toggle theme"
              className="flex w-full items-center justify-center rounded-[8px] py-2 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              {theme === 'light' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            title={isCompact ? 'Help & Support' : undefined}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]',
              isCompact && 'justify-center px-2',
            )}
          >
            <HelpCircle className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            {!isCompact && <span>Help &amp; Support</span>}
          </button>

          {user && (
            <div
              className={cn(
                'flex items-center gap-2.5 rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-main)] p-2',
                isCompact && 'justify-center p-1.5',
              )}
            >
              <NavLink
                to="/profile"
                onClick={onCloseMobile}
                className="flex min-w-0 flex-1 items-center gap-2.5"
                title={isCompact ? `${user.firstName} ${user.lastName}` : undefined}
              >
                <Avatar
                  src={user.avatar}
                  firstName={user.firstName}
                  lastName={user.lastName}
                  size="sm"
                />
                {!isCompact && (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-[var(--text-primary)]">
                      {user.firstName} {user.lastName}
                    </p>
                    <RoleBadge name={getRoleName(user.roleId)} className="mt-0.5 text-[10px]" />
                  </div>
                )}
              </NavLink>
              {!isCompact && (
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="rounded-[6px] p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-[var(--border-standard)] transition-[width] duration-200 ease-in-out lg:block',
          collapsed ? 'w-[68px]' : 'w-[224px]',
        )}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/65 transition-opacity"
          />
          <div className="relative z-10 h-full w-[260px] border-r border-[var(--border-strong)]">
            {renderNavContent(true)}
          </div>
        </div>
      )}

      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="UserNex Help & Support"
        description="Manage people. Control access. Stay secure."
        size="sm"
        footer={
          <Button variant="primary" onClick={() => setHelpOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="space-y-3 text-[13px] text-[var(--text-secondary)]">
          <p>
            UserNex manages people, roles, and security controls across your organization. Press{' '}
            <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px]">
              Ctrl + K
            </kbd>{' '}
            (or{' '}
            <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px]">
              ⌘K
            </kbd>
            ) anytime to quickly search users or jump between sections.
          </p>
          <div className="rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-elevated)] p-3">
            <p className="font-semibold text-[var(--text-primary)]">Account &amp; Access Help</p>
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">
              Review your signed-in devices under Active Sessions or update your preferences in
              Settings. Contact your Super Admin if you need additional permissions.
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}
