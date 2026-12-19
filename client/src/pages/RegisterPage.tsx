import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { toast } from 'sonner';

import { AuthShell } from '@/components/auth/AuthShell';
import { TextField } from '@/components/forms/fields';
import { Button } from '@/components/ui/Button';
import { getApiErrorMessage } from '@/lib/axios';
import { register as registerRequest } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.email('Enter a valid email'),
    phone: z
      .string()
      .trim()
      .regex(/^(?:\+977[- ]?)?9[678]\d{8}$/, 'Enter a valid Nepali mobile number')
      .optional()
      .or(z.literal('')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password is too long')
      .regex(/[A-Za-z]/, 'Password must contain a letter')
      .regex(/\d/, 'Password must contain a digit'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setUser = useAuthStore((state) => state.setUser);
  const redirect = searchParams.get('redirect') || '/';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { user } = await registerRequest({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone ? values.phone : undefined,
        password: values.password,
      });
      setUser(user);
      toast.success('Welcome to Navira — your account is ready');
      navigate(redirect, { replace: true });
    } catch (error) {
      setError('root', { message: getApiErrorMessage(error, 'Registration failed') });
    }
  });

  return (
    <AuthShell
      eyebrow="Join Navira"
      title="Create account"
      subtitle="Faster checkout, order tracking and a saved address book."
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-xl border border-sale/30 bg-sale/5 px-4 py-3 text-sm font-medium text-sale">
            {errors.root.message}
          </p>
        )}
        <TextField
          label="Full name"
          autoComplete="name"
          placeholder="Asha Sharma"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Phone (optional)"
          inputMode="tel"
          autoComplete="tel"
          placeholder="98XXXXXXXX"
          optional
          error={errors.phone?.message}
          {...register('phone')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Min. 8 characters, letters + a number"
          error={errors.password?.message}
          {...register('password')}
        />
        <TextField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Create Account
        </Button>
      </form>

      <p className="mt-7 text-center text-sm text-fog">
        Already a member?{' '}
        <Link
          to={redirect !== '/' ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login'}
          className="font-bold text-charcoal underline-offset-4 hover:text-rust hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export default RegisterPage;
