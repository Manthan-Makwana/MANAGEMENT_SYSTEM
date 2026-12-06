import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { authApi } from '@/services/api';
import { ApiError } from '@/services/apiClient';
import { useToast } from '@/context/ToastContext';
import { evaluatePasswordStrength } from '@/utils/format';
import { Logo } from '@/components/ui/Logo';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const resetSchema = z
  .object({
    token: z.string().trim().min(10, 'Valid reset token is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/\d/, 'Include at least one number')
      .regex(/[^A-Za-z0-9]/, 'Include at least one special character'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      token: searchParams.get('token') || '',
    },
  });

  const passwordValue = watch('newPassword') || '';
  const strength = evaluatePasswordStrength(passwordValue);

  const onSubmit = async (values: z.infer<typeof resetSchema>) => {
    setErrorMsg(null);
    try {
      await authApi.resetPassword(values.token, values.newPassword);
      toast({
        title: 'Password reset complete',
        description: 'You can now sign in with your new password.',
        type: 'success',
      });
      navigate('/login');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to reset password.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[var(--bg-main)] px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>

        <Card padding="lg" className="border-[var(--border-strong)]">
          <div className="mb-5">
            <h1 className="text-[22px] font-semibold">Set new password</h1>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              Enter your reset token and choose a strong new password.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 rounded-[8px] border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] text-[var(--danger)]"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input
              label="Reset Token"
              placeholder="Paste your password reset token"
              leftIcon={<KeyRound className="h-4 w-4" />}
              error={errors.token?.message}
              required
              {...register('token')}
            />

            <div>
              <Input
                label="New Password"
                type={showPassword ? 'text' : 'password'}
                leftIcon={<Lock className="h-4 w-4" />}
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
                error={errors.newPassword?.message}
                required
                {...register('newPassword')}
              />
              {passwordValue && (
                <div className="mt-2 space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((level) => (
                      <span
                        key={level}
                        className="h-1 flex-1 rounded-full transition-colors"
                        style={{
                          backgroundColor:
                            strength.score >= level
                              ? strength.score >= 4
                                ? 'var(--success)'
                                : strength.score >= 3
                                  ? 'var(--accent)'
                                  : 'var(--danger)'
                              : 'var(--border-strong)',
                        }}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Strength: <span className="font-medium text-[var(--text-primary)]">{strength.label}</span>
                  </p>
                </div>
              )}
            </div>

            <Input
              label="Confirm Password"
              type={showPassword ? 'text' : 'password'}
              leftIcon={<Lock className="h-4 w-4" />}
              error={errors.confirmPassword?.message}
              required
              {...register('confirmPassword')}
            />

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              Update Password
            </Button>
          </form>

          <div className="mt-4 text-center">
            <Link to="/login" className="text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Return to Sign In
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
