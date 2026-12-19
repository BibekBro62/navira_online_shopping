import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { toast } from 'sonner';

import { AuthShell } from '@/components/auth/AuthShell';
import { TextField } from '@/components/forms/fields';
import { Button } from '@/components/ui/Button';
import { getApiErrorMessage } from '@/lib/axios';
import { login } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setUser = useAuthStore((state) => state.setUser);
  const redirect = searchParams.get('redirect') || '/';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { user } = await login(values.email.trim().toLowerCase(), values.password);
      setUser(user);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`);
      navigate(redirect, { replace: true });
    } catch (error) {
      const message = getApiErrorMessage(error, 'Login failed');
      if (/invalid email or password/i.test(message)) {
        setError('password', { message });
      } else {
        setError('root', { message });
      }
    }
  });

  return (
    <AuthShell
      eyebrow="Members"
      title="Welcome back"
      subtitle="Sign in to track orders, manage addresses and check out faster."
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-xl border border-sale/30 bg-sale/5 px-4 py-3 text-sm font-medium text-sale">
            {errors.root.message}
          </p>
        )}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Sign In
        </Button>
      </form>

      <p className="mt-7 text-center text-sm text-fog">
        New to Navira?{' '}
        <Link
          to={redirect !== '/' ? `/register?redirect=${encodeURIComponent(redirect)}` : '/register'}
          className="font-bold text-charcoal underline-offset-4 hover:text-rust hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export default LoginPage;
