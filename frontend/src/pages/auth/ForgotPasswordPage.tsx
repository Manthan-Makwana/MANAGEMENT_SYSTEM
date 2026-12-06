import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { authApi } from '@/services/api';
import { ApiError } from '@/services/apiClient';
import { Logo } from '@/components/ui/Logo';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    setErrorMsg(null);
    try {
      const res = await authApi.forgotPassword(values.email);
      setSubmitted(true);
      if (res.data?.resetToken) {
        setDevToken(res.data.resetToken);
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to process reset request.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[var(--bg-main)] px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>

        <Card padding="lg" className="border-[var(--border-strong)]">
          {submitted ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="text-[20px] font-semibold">Check your email</h1>
              <p className="text-[13px] text-[var(--text-secondary)]">
                If an active account exists for that email address, a secure password reset token
                has been issued and logged for recovery.
              </p>
              {devToken && (
                <div className="rounded-[8px] border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-3 text-left text-[12px]">
                  <p className="font-semibold text-[var(--accent-text)]">
                    Recovery Verification Token
                  </p>
                  <p className="mt-1 break-all font-mono text-[11px] text-[var(--text-primary)]">
                    {devToken}
                  </p>
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(devToken)}`}
                    className="mt-2 inline-block font-semibold text-[var(--accent)] hover:underline"
                  >
                    Continue to Reset Password →
                  </Link>
                </div>
              )}
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-text)] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <h1 className="text-[22px] font-semibold">Reset your password</h1>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Enter your account email address to request a time-limited reset token.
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
                  label="Email Address"
                  type="email"
                  placeholder="admin@company.com"
                  leftIcon={<Mail className="h-4 w-4" />}
                  error={errors.email?.message}
                  required
                  {...register('email')}
                />
                <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                  Request Reset Token
                </Button>
              </form>

              <div className="mt-4 text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                </Link>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
