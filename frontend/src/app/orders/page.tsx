'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { ReorderButton } from '@/components/reorder-button';
import { EmptyState, ErrorState, Loading, Photo } from '@/components/ui';
import { useApi } from '@/lib/api';
import { dateTime, isFinished, money, plural, STATUS_LABELS } from '@/lib/format';
import type { Order, OrderSummary } from '@/lib/types';

export default function OrdersPage() {
  const { data, error, reload } = useApi<{ items: Order[] }>('/orders', (current) => current.items.some((order) => !isFinished(order)));
  const { data: summaryData, reload: reloadSummary } = useApi<{ summary: OrderSummary }>('/orders/summary');
  const summary = summaryData?.summary;
  // The summary depends on order status, so refetch it each time the polled list changes.
  useEffect(() => {
    if (data) void reloadSummary();
  }, [data, reloadSummary]);

  return (
    <>
      <h1 className="text-3xl">Your orders</h1>
      {summary && (
        <p className="mt-1 text-muted">
          {plural(summary.orders, 'order')}, {money(summary.totalSpent)} spent, {money(summary.totalSaved)} saved
        </p>
      )}
      {!data && (error ? <ErrorState error={error} onRetry={reload} /> : <Loading />)}
      {data?.items.length === 0 && (
        <div className="mt-6">
          <EmptyState title="No orders yet">
            <Link href="/" className="btn btn-primary mt-2">
              Browse restaurants
            </Link>
          </EmptyState>
        </div>
      )}
      <ul className="mt-6 grid gap-4">
        {data?.items.map((order) => (
          <li key={order.id} className="panel flex flex-wrap items-center gap-4">
            <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-mist">
              <Photo src={order.restaurant.imageUrl} alt="" sizes="64px" />
            </div>
            <div className="min-w-48 flex-1">
              <h2 className="text-lg">{order.restaurant.name}</h2>
              <p className="text-sm text-muted">{order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}</p>
              <p className="mt-1 text-sm">
                <strong className={isFinished(order) ? '' : 'rounded bg-marigold px-1.5 py-0.5'}>{STATUS_LABELS[order.status]}</strong>{' '}
                <span className="text-muted">
                  {dateTime(order.createdAt)}, {money(order.total)}
                </span>
              </p>
            </div>
            <div className="flex gap-2">
              {isFinished(order) && <ReorderButton order={order} />}
              <Link href={`/orders/${order.id}`} className="btn" aria-label={`View order ${order.id} from ${order.restaurant.name}`}>
                {isFinished(order) ? 'View' : 'Track'}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
