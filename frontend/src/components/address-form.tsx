'use client';

import type { FormEvent } from 'react';
import { api, useApi, useSubmit } from '@/lib/api';
import type { Address, Meta } from '@/lib/types';
import { ErrorState, FormError, Loading, SelectField, TextField } from './ui';

interface Props {
  address?: Address;
  defaultCity?: string;
  onSaved: (address: Address) => void;
  onCancel?: () => void;
}

export function AddressForm({ address, defaultCity, onSaved, onCancel }: Props) {
  const meta = useApi<Meta>('/meta');
  const { busy, error, run } = useSubmit();

  if (!meta.data) return meta.error ? <ErrorState error={meta.error} onRetry={meta.reload} /> : <Loading />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    void run(async () => {
      const result = await api<{ address: Address }>(address ? `/addresses/${address.id}` : '/addresses', address ? 'PUT' : 'POST', body);
      onSaved(result.address);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <TextField label="Name this address" name="label" placeholder="Home, work…" defaultValue={address?.label} error={error?.fields.label} />
      <TextField label="Flat, building and street" name="line1" autoComplete="address-line1" defaultValue={address?.line1} error={error?.fields.line1} />
      <TextField label="Landmark (optional)" name="line2" autoComplete="address-line2" defaultValue={address?.line2} error={error?.fields.line2} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="City" name="city" defaultValue={address?.city ?? defaultCity} error={error?.fields.city}>
          {meta.data.cities.map((city) => (
            <option key={city}>{city}</option>
          ))}
        </SelectField>
        <TextField label="PIN code" name="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} defaultValue={address?.pincode} error={error?.fields.pincode} />
      </div>
      <FormError error={error} />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Save address
        </button>
      </div>
    </form>
  );
}
