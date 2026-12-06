import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/services/apiClient';
import { Logo } from '@/components/ui/Logo';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values.identifier, values.password);
      toast({
        title: 'Signed in successfully',
        description: 'Welcome back to UserNex.',
        type: 'success',
      });
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Authentication failed. Please try again.');
      }
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[var(--bg-main)] px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo />
          <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
            Manage people. Control access. Stay secure.
          </p>
        </div>

        <Card padding="lg" className="border-[var(--border-strong)]">
          <div className="mb-5">
            <h1 className="text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
              Sign in to your workspace
            </h1>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              Enter your administrator or team credentials to continue.
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger)]"
            >
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Email or Username"
              type="text"
              autoComplete="username"
              placeholder="name@company.com or username"
              leftIcon={<Mail className="h-4 w-4" />}
              error={errors.identifier?.message}
              required
              {...register('identifier')}
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              leftIcon={<Lock className="h-4 w-4" />}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              error={errors.password?.message}
              required
              {...register('password')}
            />

            <div className="flex items-center justify-end">
              <Link
                to="/forgot-password"
                className="text-[12px] font-medium text-[var(--accent-text)] hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              Sign In
            </Button>
          </form>

          <div className="mt-5 flex items-start gap-2.5 rounded-[8px] border border-[var(--border-standard)] bg-[var(--bg-elevated)]/60 p-3 text-[12px] text-[var(--text-muted)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
            <span>
              Protected by encrypted credential verification, active session controls, and
              role-based access policies.
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
