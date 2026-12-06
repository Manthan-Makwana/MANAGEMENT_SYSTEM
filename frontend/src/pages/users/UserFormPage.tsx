import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { groupsApi, rolesApi, usersApi } from '@/services/api';
import { ApiError } from '@/services/apiClient';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { evaluatePasswordStrength } from '@/utils/format';
import { Card } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ErrorState, PermissionDeniedBanner, Skeleton } from '@/components/ui/States';
import type { AccountStatus } from '@/types';

const baseUserSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  email: z.string().trim().email('Valid email address is required'),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(32)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Letters, numbers, dot, underscore, and hyphen only'),
  phone: z.string().trim().max(30).optional(),
  department: z.string().trim().max(80).optional(),
  roleId: z.string().min(1, 'Role is required'),
  status: z.enum(['Active', 'Inactive', 'Pending', 'Suspended', 'Locked']),
  avatar: z.string().trim().url('Must be a valid URL').optional().or(z.literal('')),
  password: z.string().optional(),
  sendInvite: z.boolean().optional(),
});

type UserFormValues = z.infer<typeof baseUserSchema>;

export function UserFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { toast } = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);

  const requiredPerm = mode === 'create' ? 'users.create' : 'users.update';
  const allowed = hasPermission(requiredPerm);

  const { data: rolesRes } = useQuery({
    queryKey: ['roles'],
    queryFn: ({ signal }) => rolesApi.list(signal),
    enabled: allowed,
  });

  const { data: groupsRes } = useQuery({
    queryKey: ['groups'],
    queryFn: ({ signal }) => groupsApi.list({}, signal),
    enabled: allowed && hasPermission('groups.read'),
  });

  const {
    data: existingUserRes,
    isLoading: loadingUser,
    isError: userError,
    error: userFetchError,
  } = useQuery({
    queryKey: ['user', id],
    queryFn: ({ signal }) => usersApi.getById(id!, signal),
    enabled: mode === 'edit' && Boolean(id) && allowed,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(baseUserSchema),
    defaultValues: {
      status: 'Active',
      sendInvite: false,
    },
  });

  useEffect(() => {
    if (mode === 'edit' && existingUserRes?.data?.user) {
      const u = existingUserRes.data.user;
      const roleVal = typeof u.roleId === 'string' ? u.roleId : u.roleId?._id || '';
      reset({
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        username: u.username,
        phone: u.phone || '',
        department: u.department || '',
        roleId: roleVal,
        status: (u.status === 'Deleted' ? 'Inactive' : u.status) as UserFormValues['status'],
        avatar: u.avatar || '',
      });
      setSelectedGroups(
        (u.groupIds || []).map((g) => (typeof g === 'string' ? g : g._id)),
      );
    }
  }, [mode, existingUserRes, reset]);

  const sendInvite = watch('sendInvite');
  const passwordVal = watch('password') || '';
  const strength = evaluatePasswordStrength(passwordVal);

  const createMutation = useMutation({
    mutationFn: usersApi.create,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast({
        title: 'User created',
        description: `${res.data.firstName} ${res.data.lastName} has been provisioned.`,
        type: 'success',
      });
      navigate(`/users/${res.data._id}`);
    },
    onError: (err) => {
      setServerError(err instanceof ApiError ? err.message : 'Unable to create user.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: UserFormValues) =>
      usersApi.update(id!, {
        firstName: payload.firstName,
        lastName: payload.lastName,
        email: payload.email,
        username: payload.username,
        phone: payload.phone,
        department: payload.department,
        roleId: payload.roleId,
        status: payload.status as AccountStatus,
        avatar: payload.avatar || undefined,
        groupIds: selectedGroups,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['user', id] });
      toast({ title: 'User updated', type: 'success' });
      navigate(`/users/${id}`);
    },
    onError: (err) => {
      setServerError(err instanceof ApiError ? err.message : 'Unable to update user.');
    },
  });

  const onSubmit = (values: UserFormValues) => {
    setServerError(null);
    if (mode === 'create') {
      if (!values.sendInvite && (!values.password || values.password.length < 8)) {
        setServerError('Provide a password of at least 8 characters or enable invitation setup.');
        return;
      }
      createMutation.mutate({
        ...values,
        avatar: values.avatar || undefined,
        groupIds: selectedGroups,
      });
    } else {
      updateMutation.mutate(values);
    }
  };

  if (!allowed) {
    return (
      <PermissionDeniedBanner
        message={`You need ${requiredPerm} permission to ${mode} user accounts.`}
      />
    );
  }

  if (mode === 'edit' && loadingUser) {
    return <Skeleton className="h-96 w-full rounded-[12px]" />;
  }

  if (mode === 'edit' && userError) {
    return (
      <ErrorState
        title="Unable to load user record"
        message={(userFetchError as Error)?.message || 'User not found'}
      />
    );
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link to={mode === 'edit' && id ? `/users/${id}` : '/users'}>
          <Button variant="ghost" size="icon" aria-label="Go back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">
            {mode === 'create' ? 'Create New User' : 'Edit User Profile'}
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            {mode === 'create'
              ? 'Provision a persistent identity with role-based permissions.'
              : 'Update profile metadata, role assignment, and account status.'}
          </p>
        </div>
      </div>

      <Card padding="lg">
        {serverError && (
          <div
            role="alert"
            className="mb-5 rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-4 py-3 text-[13px] text-[var(--danger)]"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="First Name"
              required
              error={errors.firstName?.message}
              {...register('firstName')}
            />
            <Input
              label="Last Name"
              required
              error={errors.lastName?.message}
              {...register('lastName')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Email Address"
              type="email"
              required
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Username"
              required
              error={errors.username?.message}
              {...register('username')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Phone Number"
              placeholder="+1 555 010 9900"
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Input
              label="Department"
              placeholder="Security Operations"
              error={errors.department?.message}
              {...register('department')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select label="Role" required error={errors.roleId?.message} {...register('roleId')}>
              <option value="">Select role...</option>
              {rolesRes?.data?.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.name}
                </option>
              ))}
            </Select>

            <Select
              label="Account Status"
              required
              error={errors.status?.message}
              {...register('status')}
            >
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Inactive">Inactive</option>
              <option value="Suspended">Suspended</option>
              <option value="Locked">Locked</option>
            </Select>
          </div>

          <Input
            label="Profile Avatar URL (Optional)"
            placeholder="https://example.com/avatar.png"
            error={errors.avatar?.message}
            {...register('avatar')}
          />

          {groupsRes?.data && groupsRes.data.length > 0 && (
            <div>
              <span className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
                User Groups
              </span>
              <div className="flex flex-wrap gap-2">
                {groupsRes.data.map((g) => {
                  const active = selectedGroups.includes(g._id);
                  return (
                    <button
                      key={g._id}
                      type="button"
                      onClick={() =>
                        setSelectedGroups((prev) =>
                          active ? prev.filter((x) => x !== g._id) : [...prev, g._id],
                        )
                      }
                      className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-main)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {g.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'create' && (
            <div className="space-y-3 rounded-[10px] border border-[var(--border-standard)] bg-[var(--bg-elevated)]/40 p-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[var(--accent)]"
                  {...register('sendInvite')}
                />
                <span>Use secure invitation / credential setup workflow (set status Pending)</span>
              </label>

              {!sendInvite && (
                <div>
                  <Input
                    label="Initial Password"
                    type={showPassword ? 'text' : 'password'}
                    required={!sendInvite}
                    rightElement={
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    }
                    error={errors.password?.message}
                    {...register('password')}
                  />
                  {passwordVal && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex flex-1 gap-1">
                        {[1, 2, 3, 4, 5].map((lvl) => (
                          <span
                            key={lvl}
                            className="h-1 flex-1 rounded-full"
                            style={{
                              backgroundColor:
                                strength.score >= lvl
                                  ? strength.score >= 4
                                    ? 'var(--success)'
                                    : 'var(--accent)'
                                  : 'var(--border-strong)',
                            }}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)]">{strength.label}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--border-standard)] pt-4">
            <Link to={mode === 'edit' && id ? `/users/${id}` : '/users'}>
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button type="submit" loading={isPending}>
              {mode === 'create' ? 'Create User' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
