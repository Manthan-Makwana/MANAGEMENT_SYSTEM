import { Link } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export function ForbiddenPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <Card padding="lg" className="max-w-md text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
          <ShieldOff className="h-6 w-6" />
        </div>
        <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--danger)]">
          403 Forbidden
        </p>
        <h1 className="mt-1 text-[22px] font-semibold text-[var(--text-primary)]">
          Access Restricted
        </h1>
        <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
          Your current role does not grant permission to access this resource. Contact a Super
          Admin if you need elevated privileges.
        </p>
        <div className="mt-5 flex justify-center gap-2.5">
          <Link to="/dashboard">
            <Button variant="primary">Go to Dashboard</Button>
          </Link>
          <Link to="/profile">
            <Button variant="outline">My Profile</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
