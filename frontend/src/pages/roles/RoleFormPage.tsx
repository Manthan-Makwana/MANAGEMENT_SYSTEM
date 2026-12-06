import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Lock } from 'lucide-react';
import { rolesApi } from '@/services/api';
import { ApiError } from '@/services/apiClient';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ALL_PERMISSIONS, type PermissionKey } from '@/types';
import { Card } from '@/components/ui/Card';
import { Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ErrorState, PermissionDeniedBanner, Skeleton } from '@/components/ui/States';

export function RoleFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { toast } = useToast();

  const canManage = hasPermission('roles.manage');
  const canRead = hasPermission('roles.read');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [permissions, setPermissions] = useState<PermissionKey[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: roleRes, isLoading, isError, error } = useQuery({
    queryKey: ['role', id],
    queryFn: ({ signal }) => rolesApi.getById(id!, signal),
    enabled: mode === 'edit' && Boolean(id) && canRead,
  });

  useEffect(() => {
    if (mode === 'edit' && roleRes?.data) {
      setName(roleRes.data.name);
      setDescription(roleRes.data.description || '');
      setPermissions(roleRes.data.permissions || []);
    }
  }, [mode, roleRes]);

  const saveMutation = useMutation({
    mutationFn: () =>
      mode === 'create'
        ? rolesApi.create({ name: name.trim(), description: description.trim(), permissions })
        : rolesApi.update(id!, {
            ...(roleRes?.data?.isSystemRole ? {} : { name: name.trim() }),
            description: description.trim(),
            permissions,
          }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      queryClient.invalidateQueries({ queryKey: ['role', id] });
      toast({
        title: mode === 'create' ? 'Role created' : 'Role updated',
        type: 'success',
      });
      navigate('/roles');
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to save role.');
    },
  });

  if (mode === 'create' && !canManage) {
    return <PermissionDeniedBanner message="You need roles.manage permission to create roles." />;
  }
  if (mode === 'edit' && !canRead) {
    return <PermissionDeniedBanner message="You need roles.read permission to view roles." />;
  }

  if (mode === 'edit' && isLoading) {
    return <Skeleton className="h-96 w-full rounded-[12px]" />;
  }
  if (mode === 'edit' && isError) {
    return (
      <ErrorState
        title="Unable to load role"
        message={(error as Error)?.message || 'Role not found.'}
      />
    );
  }

  const isSystemRole = mode === 'edit' && Boolean(roleRes?.data?.isSystemRole);
  const isSuperAdmin = isSystemRole && roleRes?.data?.name === 'Super Admin';

  const togglePerm = (key: PermissionKey) => {
    if (!canManage || isSuperAdmin) return;
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key],
    );
  };

  const categories = Array.from(new Set(ALL_PERMISSIONS.map((p) => p.category)));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <Link to="/roles">
          <Button variant="ghost" size="icon" aria-label="Back to roles">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight">
            {mode === 'create' ? 'Create Custom Role' : `Role: ${roleRes?.data?.name || ''}`}
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Configure role metadata and granular permission flags enforced across your workspace.
          </p>
        </div>
      </div>

      <Card padding="lg">
        {isSuperAdmin && (
          <div className="mb-5 flex items-center gap-2.5 rounded-[8px] border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-3.5 py-2.5 text-[12px] text-[var(--accent-text)]">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Super Admin permissions are protected against modification to prevent lockout or
              privilege escalation.
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger)]"
          >
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setErrorMsg(null);
            if (!name.trim()) {
              setErrorMsg('Role name is required.');
              return;
            }
            saveMutation.mutate();
          }}
          className="space-y-5"
        >
          <Input
            label="Role Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canManage || isSystemRole}
            required
          />

          <Textarea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!canManage || isSuperAdmin}
            placeholder="Describe the responsibilities and scope of this role..."
          />

          <div className="space-y-4">
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
              Assigned Permissions ({permissions.length}/{ALL_PERMISSIONS.length})
            </h2>
            {categories.map((cat) => (
              <div
                key={cat}
                className="rounded-[10px] border border-[var(--border-standard)] bg-[var(--bg-main)] p-4"
              >
                <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {cat}
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ALL_PERMISSIONS.filter((p) => p.category === cat).map((perm) => {
                    const checked = permissions.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className="flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-card)] p-2.5 transition-colors hover:border-[var(--border-strong)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!canManage || isSuperAdmin}
                          onChange={() => togglePerm(perm.key)}
                          className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[var(--text-primary)]">
                            {perm.label}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {perm.description}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--border-standard)] pt-4">
            <Link to="/roles">
              <Button variant="outline">Back</Button>
            </Link>
            {canManage && !isSuperAdmin && (
              <Button type="submit" loading={saveMutation.isPending}>
                {mode === 'create' ? 'Create Role' : 'Save Permissions'}
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
