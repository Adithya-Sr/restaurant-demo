'use client';

import Link from 'next/link';
import type { FormEvent } from 'react';
import { ErrorState, FormError, Loading, TextField } from '@/components/ui';
import { api, useApi, useSubmit } from '@/lib/api';
import { money, plural } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { OwnerStats, Restaurant } from '@/lib/types';

type RestaurantData = { restaurant: Restaurant };

export default function OwnerDashboard() {
  const restaurant = useApi<RestaurantData>('/owner/restaurant');
  const stats = useApi<{ stats: OwnerStats }>('/owner/stats', () => true);
  const toggle = useSubmit();

  const error = restaurant.error ?? (stats.data ? undefined : stats.error);
  if (error && !(restaurant.data && stats.data)) {
    return (
      <ErrorState
        error={error}
        onRetry={() => {
          void restaurant.reload();
          void stats.reload();
        }}
      />
    );
  }
  if (!restaurant.data || !stats.data) return <Loading />;
  const { isOpen, name, area, city, id } = restaurant.data.restaurant;
  const today = stats.data.stats;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl">{name}</h1>
          <p className="mt-1 text-muted">
            {area}, {city}.{' '}
            <Link href={`/restaurants/${id}`} className="link">
              See your public page
            </Link>
          </p>
        </div>
        <button
          role="switch"
          aria-checked={isOpen}
          disabled={toggle.busy}
          className="btn group"
          onClick={() => toggle.run(async () => restaurant.setData(await api<RestaurantData>('/owner/restaurant', 'PATCH', { isOpen: !isOpen })))}
        >
          <span aria-hidden className="flex h-6 w-10 items-center rounded-full bg-[#8f8599] p-0.5 group-aria-checked:justify-end group-aria-checked:bg-leaf">
            <span className="size-5 rounded-full bg-white" />
          </span>
          {isOpen ? 'Open for orders' : 'Closed for orders'}
        </button>
      </div>
      <div className="mt-3">
        <FormError error={toggle.error} />
      </div>

      {today.waiting > 0 && (
        <Link href="/owner/orders" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-marigold px-5 py-4 font-bold">
          {plural(today.waiting, 'order')} waiting for your answer
          <span className="underline underline-offset-4">Review orders</span>
        </Link>
      )}

      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
        {[
          ['Food sales today', money(today.revenueToday)],
          ['Orders today', today.ordersToday],
          ['Delivered today', today.deliveredToday],
          ['In progress', today.inProgress],
        ].map(([label, value]) => (
          <div key={label} className="bg-white p-4 sm:p-5">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-sm text-muted">Food sales count accepted orders, before fees, tax and discounts.</p>

      <Settings restaurant={restaurant.data.restaurant} onSaved={restaurant.setData} />
    </>
  );
}

function Settings({ restaurant, onSaved }: { restaurant: Restaurant; onSaved: (data: RestaurantData) => void }) {
  const { busy, error, run } = useSubmit();
  const toast = useToast();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const number = (name: string) => (String(form.get(name)).trim() ? Number(form.get(name)) : null);
    const paise = (name: string) => {
      const rupees = number(name);
      return rupees === null ? null : Math.round(rupees * 100);
    };
    void run(async () => {
      const body = { description: form.get('description'), deliveryFee: paise('deliveryFee'), minOrder: paise('minOrder'), deliveryMinutes: number('deliveryMinutes') };
      onSaved(await api<RestaurantData>('/owner/restaurant', 'PATCH', body));
      toast('Settings saved.');
    });
  }

  return (
    <section className="panel mt-8">
      <h2 className="text-lg">Restaurant settings</h2>
      <form onSubmit={submit} noValidate className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <TextField label="Description" name="description" maxLength={300} defaultValue={restaurant.description} error={error?.fields.description} />
        </div>
        <TextField label="Delivery fee (₹)" name="deliveryFee" type="number" min={0} step="0.01" defaultValue={restaurant.deliveryFee / 100} error={error?.fields.deliveryFee} />
        <TextField label="Minimum order (₹)" name="minOrder" type="number" min={0} step="0.01" defaultValue={restaurant.minOrder / 100} error={error?.fields.minOrder} />
        <TextField label="Delivery time (minutes)" name="deliveryMinutes" type="number" min={5} max={180} defaultValue={restaurant.deliveryMinutes} error={error?.fields.deliveryMinutes} />
        <div className="grid gap-3 sm:col-span-3">
          <FormError error={error} />
          <button type="submit" className="btn btn-primary justify-self-start" disabled={busy}>
            Save settings
          </button>
        </div>
      </form>
    </section>
  );
}
