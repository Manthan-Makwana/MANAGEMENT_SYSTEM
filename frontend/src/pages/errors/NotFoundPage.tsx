import { Link } from 'react-router-dom';
import { FileQuestion } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <Card padding="lg" className="max-w-md text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
          <FileQuestion className="h-6 w-6" />
        </div>
        <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
          404 Not Found
        </p>
        <h1 className="mt-1 text-[22px] font-semibold text-[var(--text-primary)]">
          Page could not be found
        </h1>
        <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
          The route you requested does not exist or has been moved.
        </p>
        <div className="mt-5 flex justify-center">
          <Link to="/dashboard">
            <Button variant="primary">Return to Overview</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
