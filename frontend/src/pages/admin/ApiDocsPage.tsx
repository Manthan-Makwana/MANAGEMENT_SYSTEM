import { ExternalLink, KeyRound, Lock, Terminal } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { API_BASE_URL } from '@/services/apiClient';

const ENDPOINTS = [
  {
    method: 'GET',
    path: '/api/v1/users',
    auth: 'Basic Auth or Bearer JWT',
    perm: 'users.read',
    desc: 'List paginated users with search, sorting, role, status, and date filters.',
  },
  {
    method: 'POST',
    path: '/api/v1/users',
    auth: 'Basic Auth or Bearer JWT',
    perm: 'users.create',
    desc: 'Create a new user account with encrypted credentials and role validation.',
  },
  {
    method: 'GET',
    path: '/api/v1/users/:id',
    auth: 'Basic Auth or Bearer Token',
    perm: 'users.read',
    desc: 'Retrieve user profile, effective permissions, active sessions, and recent audit activity.',
  },
  {
    method: 'PUT / PATCH',
    path: '/api/v1/users/:id',
    auth: 'Basic Auth or Bearer Token',
    perm: 'users.update',
    desc: 'Update allowlisted user fields, role assignment, or account status.',
  },
  {
    method: 'DELETE',
    path: '/api/v1/users/:id',
    auth: 'Basic Auth or Bearer Token',
    perm: 'users.delete',
    desc: 'Soft-delete user account into the Recycle Bin with deletion metadata.',
  },
  {
    method: 'POST',
    path: '/api/v1/auth/login',
    auth: 'Public (Rate Limited)',
    perm: 'None',
    desc: 'Authenticate credentials and issue short-lived access and refresh session tokens.',
  },
  {
    method: 'POST',
    path: '/api/v1/auth/refresh',
    auth: 'Refresh Session Cookie + CSRF',
    perm: 'Session',
    desc: 'Rotate refresh session and issue a fresh access token.',
  },
  {
    method: 'GET',
    path: '/api/v1/roles',
    auth: 'Bearer Token / Basic Auth',
    perm: 'roles.read',
    desc: 'List all roles, permissions, and assigned user counts.',
  },
  {
    method: 'GET',
    path: '/api/v1/analytics/dashboard',
    auth: 'Bearer Token',
    perm: 'analytics.read',
    desc: 'Retrieve aggregated dashboard metrics, activity trends, and distributions.',
  },
];

export function ApiDocsPage() {
  const backendOrigin = API_BASE_URL.replace(/\/api\/v1$/, '') || window.location.origin;
  const swaggerUrl = `${backendOrigin}/api/docs`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight">
            API Documentation
          </h1>
          <p className="mt-0.5 text-[13px] text-[var(--text-secondary)]">
            RESTful v1 endpoints supporting HTTP Basic Authentication and Bearer token sessions.
          </p>
        </div>

        <a href={swaggerUrl} target="_blank" rel="noreferrer">
          <Button rightIcon={<ExternalLink className="h-4 w-4" />}>
            Interactive Explorer
          </Button>
        </a>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader
            title="HTTP Basic Authentication"
            description="Standard REST authentication for external integrations"
            action={<Lock className="h-4 w-4 text-[var(--accent)]" />}
          />
          <p className="text-[13px] text-[var(--text-secondary)]">
            Pass <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[12px]">Authorization: Basic &lt;base64(email:password)&gt;</code> on{' '}
            <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[12px]">/api/v1/users</code> endpoints. Credentials are verified securely and enforce identical role permissions.
          </p>
        </Card>

        <Card>
          <CardHeader
            title="Session Token Rotation"
            description="Web application authentication"
            action={<KeyRound className="h-4 w-4 text-[var(--accent)]" />}
          />
          <p className="text-[13px] text-[var(--text-secondary)]">
            The web interface uses short-lived in-memory access tokens paired with rotating{' '}
            <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[12px]">HttpOnly</code>{' '}
            refresh cookies and CSRF double-submit protection.
          </p>
        </Card>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-[var(--border-standard)] px-5 py-4">
          <h2 className="text-[16px] font-semibold">Core REST Endpoints</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--border-standard)] bg-[var(--bg-elevated)]/40 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3">Auth Scheme</th>
                <th className="px-4 py-3">Permission</th>
                <th className="px-4 py-3">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-standard)]">
              {ENDPOINTS.map((ep) => (
                <tr key={`${ep.method}-${ep.path}`} className="hover:bg-[var(--bg-elevated)]/40">
                  <td className="px-4 py-3 font-mono text-[12px] font-semibold text-[var(--accent-text)]">
                    {ep.method}
                  </td>
                  <td className="px-4 py-3 font-mono text-[12px]">{ep.path}</td>
                  <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">{ep.auth}</td>
                  <td className="px-4 py-3 font-mono text-[12px] text-[var(--text-muted)]">
                    {ep.perm}
                  </td>
                  <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">{ep.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Example Basic Auth Request"
          action={<Terminal className="h-4 w-4 text-[var(--accent)]" />}
        />
        <pre className="overflow-x-auto rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-main)] p-4 font-mono text-[12px] text-[var(--text-primary)]">
{`curl -X GET "${backendOrigin}/api/v1/users?page=1&limit=10" \\
  -u "admin@your-domain.com:YOUR_PASSWORD"`}
        </pre>
      </Card>
    </div>
  );
}
