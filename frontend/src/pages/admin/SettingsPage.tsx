import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Laptop, Moon, Save, Shield, Sun } from 'lucide-react';
import { settingsApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme, type ThemeMode } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/States';
import type { SystemSettings } from '@/types';
import { cn } from '@/utils/cn';

export function SettingsPage() {
  const { user, hasPermission, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const canManageSystem = hasPermission('settings.manage');

  const [notifPrefs, setNotifPrefs] = useState({
    securityAlerts: user?.preferences?.notifications?.securityAlerts ?? true,
    userEvents: user?.preferences?.notifications?.userEvents ?? true,
    roleChanges: user?.preferences?.notifications?.roleChanges ?? true,
    systemUpdates: user?.preferences?.notifications?.systemUpdates ?? true,
  });

  const [sysForm, setSysForm] = useState<SystemSettings>({
    retentionDays: 30,
    autoPurgeEnabled: true,
    maxFailedLoginAttempts: 5,
    lockoutDurationMinutes: 15,
    passwordMinLength: 8,
    requireUppercase: true,
    requireNumber: true,
    requireSpecialChar: true,
    sessionIdleTimeoutMinutes: 60,
    defaultPaginationSize: 10,
    allowSelfPasswordReset: true,
  });

  const { data: sysRes, isLoading, isError, error } = useQuery({
    queryKey: ['settings', 'system'],
    queryFn: ({ signal }) => settingsApi.getSystem(signal),
    enabled: canManageSystem,
  });

  useEffect(() => {
    if (sysRes?.data) {
      setSysForm(sysRes.data);
    }
  }, [sysRes]);

  const savePrefsMutation = useMutation({
    mutationFn: (nextTheme: ThemeMode) =>
      settingsApi.updateMyProfile({
        preferences: {
          theme: nextTheme,
          notifications: notifPrefs,
        },
      }),
    onSuccess: async () => {
      await refreshUser();
      toast({ title: 'User preferences saved', type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Save failed', description: err.message, type: 'error' }),
  });

  const saveSystemMutation = useMutation({
    mutationFn: (payload: Partial<SystemSettings>) => settingsApi.updateSystem(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast({ title: 'System policies updated', type: 'success' });
    },
    onError: (err: Error) => toast({ title: 'Save failed', description: err.message, type: 'error' }),
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">Settings</h1>
        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
          Manage appearance, notification preferences, and organization-wide security policies.
        </p>
      </div>

      {/* Personal Preferences */}
      <Card>
        <CardHeader
          title="Appearance & Notification Preferences"
          description="Persisted across sessions in your account profile"
        />
        <div className="space-y-5">
          <div>
            <span className="mb-2 block text-[12px] font-medium text-[var(--text-secondary)]">
              Interface Theme
            </span>
            <div className="grid grid-cols-3 gap-2.5 max-w-md">
              {(
                [
                  { id: 'dark', label: 'Dark', icon: <Moon className="h-4 w-4" /> },
                  { id: 'light', label: 'Light', icon: <Sun className="h-4 w-4" /> },
                  { id: 'system', label: 'System', icon: <Laptop className="h-4 w-4" /> },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-[8px] border px-3 py-2.5 text-[13px] font-medium transition-colors',
                    theme === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-main)] text-[var(--text-secondary)]',
                  )}
                >
                  {opt.icon}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-[12px] font-medium text-[var(--text-secondary)]">
              In-App Notifications
            </span>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(
                [
                  { key: 'securityAlerts', label: 'Security alerts & failed logins' },
                  { key: 'userEvents', label: 'User registrations & restorations' },
                  { key: 'roleChanges', label: 'Role & permission updates' },
                  { key: 'systemUpdates', label: 'System & retention events' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-main)] p-3 text-[13px]"
                >
                  <input
                    type="checkbox"
                    checked={notifPrefs[item.key]}
                    onChange={(e) =>
                      setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          <Button
            leftIcon={<Save className="h-4 w-4" />}
            loading={savePrefsMutation.isPending}
            onClick={() => savePrefsMutation.mutate(theme)}
          >
            Save Personal Preferences
          </Button>
        </div>
      </Card>

      {/* Organization System Settings */}
      {canManageSystem && (
        <Card>
          <CardHeader
            title="System Security & Retention Policies"
            description="Restricted to administrators with settings.manage permission"
            action={<Shield className="h-5 w-5 text-[var(--accent)]" />}
          />

          {isError ? (
            <ErrorState
              title="Unable to load system settings"
              message={(error as Error)?.message || 'Server error'}
            />
          ) : isLoading ? (
            <Skeleton className="h-64 rounded-[12px]" />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveSystemMutation.mutate(sysForm);
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Recycle Bin Retention (Days)"
                  type="number"
                  min={1}
                  max={365}
                  value={sysForm.retentionDays}
                  onChange={(e) =>
                    setSysForm((p) => ({ ...p, retentionDays: Number(e.target.value) }))
                  }
                />
                <Input
                  label="Max Failed Login Attempts"
                  type="number"
                  min={3}
                  max={20}
                  value={sysForm.maxFailedLoginAttempts}
                  onChange={(e) =>
                    setSysForm((p) => ({ ...p, maxFailedLoginAttempts: Number(e.target.value) }))
                  }
                />
                <Input
                  label="Lockout Duration (Minutes)"
                  type="number"
                  min={1}
                  max={1440}
                  value={sysForm.lockoutDurationMinutes}
                  onChange={(e) =>
                    setSysForm((p) => ({ ...p, lockoutDurationMinutes: Number(e.target.value) }))
                  }
                />
                <Input
                  label="Minimum Password Length"
                  type="number"
                  min={8}
                  max={64}
                  value={sysForm.passwordMinLength}
                  onChange={(e) =>
                    setSysForm((p) => ({ ...p, passwordMinLength: Number(e.target.value) }))
                  }
                />
                <Input
                  label="Session Idle Timeout (Minutes)"
                  type="number"
                  min={5}
                  max={1440}
                  value={sysForm.sessionIdleTimeoutMinutes}
                  onChange={(e) =>
                    setSysForm((p) => ({
                      ...p,
                      sessionIdleTimeoutMinutes: Number(e.target.value),
                    }))
                  }
                />
                <Input
                  label="Default Table Pagination Size"
                  type="number"
                  min={5}
                  max={100}
                  value={sysForm.defaultPaginationSize}
                  onChange={(e) =>
                    setSysForm((p) => ({ ...p, defaultPaginationSize: Number(e.target.value) }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-[8px] border border-[var(--border-standard)] p-3 text-[13px]">
                  <input
                    type="checkbox"
                    checked={sysForm.autoPurgeEnabled}
                    onChange={(e) =>
                      setSysForm((p) => ({ ...p, autoPurgeEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Enable automatic retention cleanup job</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-[8px] border border-[var(--border-standard)] p-3 text-[13px]">
                  <input
                    type="checkbox"
                    checked={sysForm.requireUppercase}
                    onChange={(e) =>
                      setSysForm((p) => ({ ...p, requireUppercase: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Require uppercase characters in passwords</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-[8px] border border-[var(--border-standard)] p-3 text-[13px]">
                  <input
                    type="checkbox"
                    checked={sysForm.requireNumber}
                    onChange={(e) =>
                      setSysForm((p) => ({ ...p, requireNumber: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Require numbers in passwords</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 rounded-[8px] border border-[var(--border-standard)] p-3 text-[13px]">
                  <input
                    type="checkbox"
                    checked={sysForm.requireSpecialChar}
                    onChange={(e) =>
                      setSysForm((p) => ({ ...p, requireSpecialChar: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Require special characters in passwords</span>
                </label>
              </div>

              <Button
                type="submit"
                leftIcon={<Save className="h-4 w-4" />}
                loading={saveSystemMutation.isPending}
              >
                Save System Policies
              </Button>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
