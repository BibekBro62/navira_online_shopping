import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { MapPin, Pencil, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { AddressForm } from '@/components/forms/AddressForm';
import { TextField } from '@/components/forms/fields';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import {
  addAddress,
  changePassword,
  deleteAddress,
  getAddresses,
  setDefaultAddress,
  updateAddress,
  updateMe,
} from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';
import type { Address } from '@/types/api';
import { formatDate } from '@/utils/format';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+977[- ]?)?9[678]\d{8}$/, 'Enter a valid Nepali mobile number')
    .optional()
    .or(z.literal('')),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72)
      .regex(/[A-Za-z]/, 'Password must contain a letter')
      .regex(/\d/, 'Password must contain a digit'),
    confirmPassword: z.string().min(1, 'Please confirm the new password'),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof passwordSchema>;

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-white p-6 sm:p-8" aria-label={title}>
      <h2 className="font-display text-2xl font-semibold text-charcoal">{title}</h2>
      {description && <p className="mt-1 text-sm text-fog">{description}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function AccountPage() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const queryClient = useQueryClient();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const addressesQuery = useQuery({
    queryKey: ['auth', 'addresses'],
    queryFn: getAddresses,
    enabled: Boolean(user),
  });
  const addresses = addressesQuery.data ?? [];

  const {
    register: registerProfile,
    handleSubmit: submitProfile,
    formState: { errors: profileErrors, isSubmitting: savingProfile },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: { name: user?.name ?? '', phone: user?.phone ?? '' },
  });

  const {
    register: registerPassword,
    handleSubmit: submitPassword,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors, isSubmitting: changingPassword },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  const applyAddresses = (next: Address[]) => {
    queryClient.setQueryData(['auth', 'addresses'], next);
    // Keep the header's cached user addresses in sync for checkout.
    void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  };

  const addMutation = useMutation({
    mutationFn: (address: Omit<Address, '_id'>) => addAddress(address),
    onSuccess: (next) => {
      applyAddresses(next);
      setShowAddForm(false);
      toast.success('Address added to your book');
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, address }: { id: string; address: Partial<Address> }) =>
      updateAddress(id, address),
    onSuccess: (next) => {
      applyAddresses(next);
      setEditingId(null);
      toast.success('Address updated');
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAddress(id),
    onSuccess: (next) => {
      applyAddresses(next);
      setConfirmDeleteId(null);
      toast.success('Address removed');
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: string) => setDefaultAddress(id),
    onSuccess: (next) => {
      applyAddresses(next);
      toast.success('Default delivery address updated');
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  if (!user) return null;

  const onSaveProfile = submitProfile(async (values) => {
    try {
      const updated = await updateMe({
        name: values.name.trim(),
        phone: values.phone ? values.phone : undefined,
      });
      setUser(updated);
      toast.success('Profile updated');
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  });

  const onChangePassword = submitPassword(async (values) => {
    try {
      const updated = await changePassword(values.currentPassword, values.newPassword);
      setUser(updated);
      resetPasswordForm();
      toast.success('Password changed. Other sessions have been signed out.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not change password'));
    }
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-[11px] font-bold tracking-[0.22em] text-rust uppercase">Account</p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-charcoal">
        Namaste, {user.name.split(' ')[0]}
      </h1>
      <p className="mt-2 text-sm text-fog">
        {user.email} · Member since {formatDate(user.createdAt)}
        {user.role !== 'customer' && (
          <span className="ml-2 rounded-full bg-obsidian px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-alabaster uppercase">
            {user.role}
          </span>
        )}
      </p>

      <div className="mt-10 space-y-8">
        <SectionCard title="Profile" description="Your name and the phone we use for delivery calls.">
          <form onSubmit={onSaveProfile} className="grid gap-4 sm:grid-cols-2" noValidate>
            <TextField
              label="Full name"
              autoComplete="name"
              error={profileErrors.name?.message}
              {...registerProfile('name')}
            />
            <TextField
              label="Phone"
              inputMode="tel"
              autoComplete="tel"
              optional
              error={profileErrors.phone?.message}
              {...registerProfile('phone')}
            />
            <div className="sm:col-span-2">
              <Button type="submit" loading={savingProfile}>
                Save Profile
              </Button>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          title="Delivery Addresses"
          description="Saved addresses speed up checkout. Exactly one can be your default."
        >
          {addressesQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
            </div>
          ) : (
            <div className="space-y-4">
              {addresses.length === 0 && !showAddForm && (
                <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-sm text-fog">
                  No saved addresses yet. Add one and checkout becomes one-tap.
                </p>
              )}

              {addresses.map((address) => {
                const isEditing = editingId === address._id;
                return (
                  <div key={address._id} className="rounded-2xl border border-line bg-alabaster p-5">
                    {isEditing ? (
                      <AddressForm
                        initialValues={address}
                        submitLabel="Save Address"
                        isSubmitting={updateMutation.isPending}
                        onCancel={() => setEditingId(null)}
                        onSubmit={(values) =>
                          updateMutation.mutate({ id: address._id!, address: values })
                        }
                      />
                    ) : (
                      <>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="flex flex-wrap items-center gap-2 font-bold text-charcoal">
                              <MapPin className="h-4 w-4 text-rust" aria-hidden />
                              {address.label || (address.isDefault ? 'Default address' : 'Address')}
                              {address.isDefault && (
                                <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  <Star className="h-3 w-3 fill-emerald-600 text-emerald-600" aria-hidden />
                                  DEFAULT
                                </span>
                              )}
                            </p>
                            <p className="mt-1.5 text-sm text-charcoal/85">
                              {address.fullName} · {address.phone}
                            </p>
                            <p className="text-sm text-fog">
                              {address.addressLine}
                              {address.landmark ? ` (near ${address.landmark})` : ''}, {address.municipality}
                              , {address.district}, {address.province}
                              {address.postalCode ? ` ${address.postalCode}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {!address.isDefault && (
                            <Button
                              variant="outline"
                              size="sm"
                              loading={setDefaultMutation.isPending}
                              onClick={() => setDefaultMutation.mutate(address._id!)}
                            >
                              Set as Default
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingId(address._id!)}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                          </Button>
                          {confirmDeleteId === address._id ? (
                            <>
                              <Button
                                size="sm"
                                className="bg-sale hover:bg-sale/90"
                                loading={deleteMutation.isPending}
                                onClick={() => deleteMutation.mutate(address._id!)}
                              >
                                Confirm Delete
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>
                                Keep
                              </Button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(address._id!)}
                              className="flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-sale transition hover:bg-sale/5"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}

              {showAddForm ? (
                <div className="rounded-2xl border border-line bg-alabaster p-5">
                  <AddressForm
                    submitLabel="Add Address"
                    isSubmitting={addMutation.isPending}
                    onCancel={() => setShowAddForm(false)}
                    onSubmit={(values) => addMutation.mutate(values)}
                  />
                </div>
              ) : (
                <Button variant="outline" onClick={() => setShowAddForm(true)} className={cn(confirmDeleteId && 'hidden')}>
                  + Add New Address
                </Button>
              )}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Change Password"
          description="Changing your password signs out every other session for security."
        >
          <form onSubmit={onChangePassword} className="grid gap-4 sm:grid-cols-2" noValidate>
            <TextField
              label="Current password"
              type="password"
              autoComplete="current-password"
              className="sm:col-span-2"
              error={passwordErrors.currentPassword?.message}
              {...registerPassword('currentPassword')}
            />
            <TextField
              label="New password"
              type="password"
              autoComplete="new-password"
              error={passwordErrors.newPassword?.message}
              {...registerPassword('newPassword')}
            />
            <TextField
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              error={passwordErrors.confirmPassword?.message}
              {...registerPassword('confirmPassword')}
            />
            <div className="sm:col-span-2">
              <Button type="submit" loading={changingPassword}>
                Update Password
              </Button>
            </div>
          </form>
        </SectionCard>
      </div>
    </div>
  );
}

export default AccountPage;
