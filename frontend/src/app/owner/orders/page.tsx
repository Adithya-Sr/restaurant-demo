'use client';

import { useState } from 'react';
import { EmptyState, ErrorState, Loading, VegMark } from '@/components/ui';
import { api, toApiError, useApi } from '@/lib/api';
import { addressText, dateTime, money, STATUS_LABELS } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { Order, OrderStatus } from '@/lib/types';

const NEXT_STEP: Partial<Record<OrderStatus, [status: OrderStatus, label: string]>> = {
  placed: ['accepted', 'Accept'],
  accepted: ['preparing', 'Start preparing'],
  preparing: ['ready', 'Mark ready'],
};

export default function OwnerOrdersPage() {
  const [scope, setScope] = useState<'active' | 'past'>('active');
  const { data, error, reload } = useApi<{ items: Order[] }>(`/owner/orders?scope=${scope}`, () => true);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Orders</h1>
        <div role="group" aria-label="Show orders" className="flex gap-2">
          {(['active', 'past'] as const).map((value) => (
            <button key={value} aria-pressed={scope === value} className="btn aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white" onClick={() => setScope(value)}>
              {value === 'active' ? 'Active' : 'Past'}
            </button>
          ))}
        </div>
      </div>
      {error && data && (
        <p role="status" className="mt-4 rounded-lg bg-marigold-soft px-4 py-2 text-sm">
          Live updates paused. {error.message}
        </p>
      )}
      {!data && (error ? <ErrorState error={error} onRetry={reload} /> : <Loading />)}
      {data?.items.length === 0 && (
        <div className="mt-6">
          <EmptyState title={scope === 'active' ? 'No active orders' : 'No past orders'}>{scope === 'active' && 'New orders appear here on their own.'}</EmptyState>
        </div>
      )}
      <ul className="mt-6 grid items-start gap-4 lg:grid-cols-2">
        {data?.items.map((order) => (
          <OrderCard key={order.id} order={order} onChanged={reload} />
        ))}
      </ul>
    </>
  );
}

function OrderCard({ order, onChanged }: { order: Order; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const next = NEXT_STEP[order.status];

  async function move(status: OrderStatus) {
    setBusy(true);
    try {
      await api(`/owner/orders/${order.id}/status`, 'POST', { status });
    } catch (error) {
      toast(toApiError(error).message);
    }
    await onChanged(); // also after a conflict, to show what the order became
    setBusy(false);
  }

  return (
    <li className={`panel ${order.status === 'placed' ? 'border-ink ring-4 ring-marigold' : ''}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">Order {order.id}</h2>
        <strong className="text-sm">{order.status === 'placed' ? 'New order' : STATUS_LABELS[order.status]}</strong>
      </div>
      <p className="text-sm text-muted">{dateTime(order.createdAt)}</p>
      <ul className="my-4 grid gap-1.5">
        {order.items.map((item, index) => (
          <li key={index} className="flex items-center gap-2">
            <VegMark isVeg={item.isVeg} />
            <strong>{item.quantity} ×</strong> {item.name}
          </li>
        ))}
      </ul>
      {order.notes && <p className="mb-3 rounded-lg bg-marigold-soft px-3 py-2 text-sm break-words">{order.notes}</p>}
      <p className="text-sm break-words text-muted">
        {order.customer.name},{' '}
        <a className="link" href={`tel:+91${order.customer.phone}`}>
          {order.customer.phone}
        </a>
        <br />
        {addressText(order.address)}
      </p>
      <p className="mt-2 text-sm">
        <strong>{money(order.total)}</strong>, {order.paymentMethod === 'cod' ? 'cash on delivery' : 'demo payment'}
      </p>
      {next && (
        <div className="mt-4 flex gap-2">
          <button className="btn btn-primary flex-1" disabled={busy} onClick={() => move(next[0])}>
            {next[1]}
          </button>
          {order.status === 'placed' && (
            <button className="btn btn-danger" disabled={busy} onClick={() => move('rejected')}>
              Reject
            </button>
          )}
        </div>
      )}
      {order.status === 'ready' && <p className="mt-4 text-sm text-muted">A simulated courier will collect this shortly.</p>}
    </li>
  );
}
