import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/forms/fields';
import type { Address } from '@/types/api';
import { NEPAL_PROVINCES } from '@/utils/constants';
import { addressSchema, type AddressFormValues } from '@/validators/address';

interface AddressFormProps {
  initialValues?: Partial<Address>;
  submitLabel: string;
  isSubmitting?: boolean;
  onSubmit: (values: Omit<Address, '_id'>) => void | Promise<void>;
  onCancel?: () => void;
}

/**
 * Shared structured delivery-address form (account book + checkout inline).
 * Empty optional strings are stripped before submit so the API never sees
 * `email: ''` (which would fail its format validator).
 */
export function AddressForm({
  initialValues,
  submitLabel,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: AddressFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: initialValues?.label ?? '',
      fullName: initialValues?.fullName ?? '',
      phone: initialValues?.phone ?? '',
      email: initialValues?.email ?? '',
      province: (initialValues?.province as AddressFormValues['province']) ?? undefined,
      district: initialValues?.district ?? '',
      municipality: initialValues?.municipality ?? '',
      landmark: initialValues?.landmark ?? '',
      addressLine: initialValues?.addressLine ?? '',
      postalCode: initialValues?.postalCode ?? '',
    },
  });

  const submit = handleSubmit(async (values) => {
    const cleaned: Omit<Address, '_id'> = { ...values };
    if (!cleaned.email) delete cleaned.email;
    if (!cleaned.landmark) delete cleaned.landmark;
    if (!cleaned.postalCode) delete cleaned.postalCode;
    if (!cleaned.label) delete cleaned.label;
    await onSubmit(cleaned);
  });

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Full name"
          placeholder="Asha Sharma"
          autoComplete="name"
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <TextField
          label="Phone"
          placeholder="98XXXXXXXX"
          inputMode="tel"
          autoComplete="tel"
          error={errors.phone?.message}
          {...register('phone')}
        />
        <TextField
          label="Email"
          placeholder="you@example.com"
          type="email"
          autoComplete="email"
          optional
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Label"
          placeholder="Home / Office"
          optional
          error={errors.label?.message}
          {...register('label')}
        />
        <SelectField
          label="Province"
          defaultValue=""
          error={errors.province?.message}
          {...register('province')}
        >
          <option value="" disabled>
            Select province
          </option>
          {NEPAL_PROVINCES.map((province) => (
            <option key={province} value={province}>
              {province}
            </option>
          ))}
        </SelectField>
        <TextField
          label="District"
          placeholder="Kathmandu"
          error={errors.district?.message}
          {...register('district')}
        />
        <TextField
          label="Municipality / City"
          placeholder="Kathmandu Metropolitan City"
          error={errors.municipality?.message}
          {...register('municipality')}
        />
        <TextField
          label="Landmark"
          placeholder="Near Basantapur Tower"
          optional
          error={errors.landmark?.message}
          {...register('landmark')}
        />
        <TextField
          label="Street address"
          placeholder="House no, street, tole"
          error={errors.addressLine?.message}
          className="sm:col-span-2"
          {...register('addressLine')}
        />
        <TextField
          label="Postal code"
          placeholder="44600"
          optional
          inputMode="numeric"
          error={errors.postalCode?.message}
          {...register('postalCode')}
        />
      </div>
      <div className="flex flex-wrap gap-3 pt-1">
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export default AddressForm;
