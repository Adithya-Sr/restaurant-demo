'use client';

import Link from 'next/link';
import { useState } from 'react';
import { RequireRole, SignOutButton } from '@/components/account-access';
import { AddressForm } from '@/components/address-form';
import { RestaurantCard } from '@/components/restaurant-card';
import { Dialog, ErrorState, FormError, Loading } from '@/components/ui';
import { api, useApi, useSubmit } from '@/lib/api';
import { addressText } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Address, Restaurant } from '@/lib/types';

export default function AccountPage() {
  return (
    <RequireRole role="customer">
      <Account />
    </RequireRole>
  );
}

function Account() {
  const { user } = useSession();
  const favourites = useApi<{ items: Restaurant[] }>('/favourites');
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl">{user?.name}</h1>
          <p className="mt-1 text-muted">
            {user?.email}, +91 {user?.phone}
          </p>
        </div>
        <SignOutButton />
      </div>
      <Addresses />
      <section className="mt-10">
        <h2 className="text-xl">Favourite restaurants</h2>
        {!favourites.data && (favourites.error ? <ErrorState error={favourites.error} onRetry={favourites.reload} /> : <Loading />)}
        {favourites.data?.items.length === 0 && (
          <p className="mt-2 text-muted">
            Nothing saved yet.{' '}
            <Link href="/" className="link text-ink">
              Browse restaurants
            </Link>
          </p>
        )}
        <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {favourites.data?.items.map((restaurant) => (
            <li key={restaurant.id}>
              <RestaurantCard restaurant={restaurant} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Addresses() {
  const { data, error, reload } = useApi<{ items: Address[] }>('/addresses');
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Address | null>(null);
  return (
    <section className="mt-10">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl">Addresses</h2>
        <button className="btn" onClick={() => setEditing('new')}>
          Add address
        </button>
      </div>
      {!data && (error ? <ErrorState error={error} onRetry={reload} /> : <Loading />)}
      {data?.items.length === 0 && <p className="mt-2 text-muted">Add one now to check out faster.</p>}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {data?.items.map((address) => (
          <li key={address.id} className="panel break-words">
            <h3>{address.label}</h3>
            <p className="mt-1 text-sm text-muted">{addressText(address)}</p>
            <div className="mt-3 flex gap-2">
              <button className="btn" aria-label={`Edit ${address.label}`} onClick={() => setEditing(address)}>
                Edit
              </button>
              <button className="btn btn-danger" aria-label={`Delete ${address.label}`} onClick={() => setDeleting(address)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      {editing && (
        <Dialog title={editing === 'new' ? 'Add an address' : 'Edit address'} onClose={() => setEditing(null)}>
          <AddressForm
            address={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              void reload();
            }}
          />
        </Dialog>
      )}
      {deleting && (
        <DeleteAddressDialog
          key={deleting.id}
          address={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={async () => {
            setDeleting(null);
            await reload();
          }}
        />
      )}
    </section>
  );
}

/** Owns its submission state, so an earlier failure never shows in a new dialog. */
function DeleteAddressDialog({ address, onClose, onDeleted }: { address: Address; onClose: () => void; onDeleted: () => Promise<void> }) {
  const removal = useSubmit();
  return (
    <Dialog title={`Delete ${address.label}?`} onClose={onClose}>
      <p className="mb-4 text-muted">Past orders keep their delivery address.</p>
      <FormError error={removal.error} />
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn" onClick={onClose}>
          Keep address
        </button>
        <button
          className="btn btn-danger"
          disabled={removal.busy}
          onClick={() =>
            removal.run(async () => {
              await api(`/addresses/${address.id}`, 'DELETE');
              await onDeleted();
            })
          }
        >
          Delete address
        </button>
      </div>
    </Dialog>
  );
}
