import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff, KeyRound, UserCheck } from 'lucide-react';
import { authApi, settingsApi } from '@/services/api';
import { ApiError } from '@/services/apiClient';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { evaluatePasswordStrength, formatDate, getRoleName } from '@/utils/format';
import { Card, CardHeader } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { RoleBadge, StatusBadge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  phone: z.string().trim().max(30).optional(),
  department: z.string().trim().max(80).optional(),
  avatar: z.string().trim().url('Must be a valid URL').optional().or(z.literal('')),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/\d/, 'Include at least one number')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [showPw, setShowPw] = useState(false);

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    values: {
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      phone: user?.phone || '',
      department: user?.department || '',
      avatar: user?.avatar || '',
    },
  });

  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
  });

  const newPw = passwordForm.watch('newPassword') || '';
  const strength = evaluatePasswordStrength(newPw);

  const updateProfileMutation = useMutation({
    mutationFn: settingsApi.updateMyProfile,
    onSuccess: async () => {
      await refreshUser();
      toast({ title: 'Profile updated', type: 'success' });
    },
    onError: (err) =>
      toast({
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unable to save profile.',
        type: 'error',
      }),
  });

  const changePasswordMutation = useMutation({
    mutationFn: (vals: z.infer<typeof passwordSchema>) =>
      authApi.changePassword(vals.currentPassword, vals.newPassword),
    onSuccess: () => {
      passwordForm.reset();
      toast({ title: 'Password updated successfully', type: 'success' });
    },
    onError: (err) =>
      toast({
        title: 'Password change failed',
        description: err instanceof ApiError ? err.message : 'Unable to update password.',
        type: 'error',
      }),
  });

  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">My Profile</h1>
        <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
          Manage your personal identity details and account password.
        </p>
      </div>

      <Card padding="lg">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            src={user.avatar}
            firstName={user.firstName}
            lastName={user.lastName}
            size="xl"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[20px] font-semibold">
                {user.firstName} {user.lastName}
              </h2>
              <StatusBadge status={user.status} />
              <RoleBadge name={getRoleName(user.roleId)} />
            </div>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              {user.email} · @{user.username} · <span className="font-mono">{user.userId}</span>
            </p>
            <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
              Member since {formatDate(user.createdAt)}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile Information" description="Edit your permitted profile fields" />
          <form
            onSubmit={profileForm.handleSubmit((vals) =>
              updateProfileMutation.mutate({ ...vals, avatar: vals.avatar || undefined }),
            )}
            className="space-y-4"
            noValidate
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="First Name"
                required
                error={profileForm.formState.errors.firstName?.message}
                {...profileForm.register('firstName')}
              />
              <Input
                label="Last Name"
                required
                error={profileForm.formState.errors.lastName?.message}
                {...profileForm.register('lastName')}
              />
            </div>
            <Input
              label="Phone Number"
              error={profileForm.formState.errors.phone?.message}
              {...profileForm.register('phone')}
            />
            <Input
              label="Department"
              error={profileForm.formState.errors.department?.message}
              {...profileForm.register('department')}
            />
            <Input
              label="Avatar URL"
              error={profileForm.formState.errors.avatar?.message}
              {...profileForm.register('avatar')}
            />
            <Button
              type="submit"
              leftIcon={<UserCheck className="h-4 w-4" />}
              loading={updateProfileMutation.isPending}
            >
              Save Profile
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Change Password" description="Update your authentication credentials" />
          <form
            onSubmit={passwordForm.handleSubmit((vals) => changePasswordMutation.mutate(vals))}
            className="space-y-4"
            noValidate
          >
            <Input
              label="Current Password"
              type={showPw ? 'text' : 'password'}
              required
              error={passwordForm.formState.errors.currentPassword?.message}
              {...passwordForm.register('currentPassword')}
            />
            <div>
              <Input
                label="New Password"
                type={showPw ? 'text' : 'password'}
                required
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPw((p) => !p)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="rounded p-1 text-[var(--text-muted)]"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
                error={passwordForm.formState.errors.newPassword?.message}
                {...passwordForm.register('newPassword')}
              />
              {newPw && (
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Strength: <strong className="text-[var(--text-primary)]">{strength.label}</strong>
                </p>
              )}
            </div>
            <Input
              label="Confirm New Password"
              type={showPw ? 'text' : 'password'}
              required
              error={passwordForm.formState.errors.confirmPassword?.message}
              {...passwordForm.register('confirmPassword')}
            />
            <Button
              type="submit"
              variant="secondary"
              leftIcon={<KeyRound className="h-4 w-4" />}
              loading={changePasswordMutation.isPending}
            >
              Update Password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
