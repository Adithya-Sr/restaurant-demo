'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PriceBreakdown } from '@/components/price-breakdown';
import { ReorderButton } from '@/components/reorder-button';
import { Dialog, ErrorState, FormError, Loading, VegMark } from '@/components/ui';
import { api, useApi, useSubmit } from '@/lib/api';
import { addressText, dateTime, isFinished, money, ORDER_STEPS, STATUS_LABELS, time } from '@/lib/format';
import type { Order } from '@/lib/types';

type OrderData = { order: Order };

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload, setData } = useApi<OrderData>(`/orders/${id}`, ({ order }) => !isFinished(order));
  const [cancelling, setCancelling] = useState(false);
  const cancel = useSubmit();

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;
  const { order } = data;
  const stopped = order.status === 'cancelled' || order.status === 'rejected';

  return (
    <>
      <Link href="/orders" className="link text-sm">
        All orders
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl" aria-live="polite">
            {STATUS_LABELS[order.status]}
          </h1>
          <p className="mt-1 text-muted">
            Order {order.id} from{' '}
            <Link href={`/restaurants/${order.restaurant.id}`} className="link">
              {order.restaurant.name}
            </Link>
            , {dateTime(order.createdAt)}
          </p>
        </div>
        {order.status === 'placed' && (
          <button className="btn btn-danger" onClick={() => setCancelling(true)}>
            Cancel order
          </button>
        )}
        {isFinished(order) && <ReorderButton order={order} />}
      </div>
      {error && (
        <p role="status" className="mt-4 rounded-lg bg-marigold-soft px-4 py-2 text-sm">
          Live updates paused. {error.message}
        </p>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="grid gap-6">
          <section className="panel">
            <h2 className="text-lg">Progress</h2>
            {!isFinished(order) && <p className="text-sm text-muted">This restaurant usually delivers in about {order.restaurant.deliveryMinutes} minutes.</p>}
            <ol className="mt-4">
              {(stopped ? order.events.map((event) => event.status) : ORDER_STEPS).map((step) => {
                const event = order.events.find((candidate) => candidate.status === step);
                const current = step === order.status;
                return (
                  <li
                    key={step}
                    aria-current={current ? 'step' : undefined}
                    className="relative flex justify-between gap-4 pb-6 pl-8 before:absolute before:top-3 before:left-[7px] before:h-full before:w-0.5 before:bg-line last:pb-0 last:before:hidden"
                  >
                    <span
                      aria-hidden
                      className={`absolute top-1 left-0 size-4 rounded-full border-2 ${current ? 'border-ink bg-marigold' : event ? 'border-ink bg-ink' : 'border-line bg-white'}`}
                    />
                    <span className={current ? 'font-bold' : event ? '' : 'text-muted'}>{STATUS_LABELS[step]}</span>
                    {event && <span className="text-sm text-muted tabular-nums">{time(event.at)}</span>}
                  </li>
                );
              })}
            </ol>
          </section>
          {order.status === 'delivered' && <ReviewSection order={order} onSaved={setData} />}
          <section className="panel">
            <h2 className="text-lg">Delivery details</h2>
            <p className="mt-2 break-words">
              <strong>{order.address.label}</strong>, {addressText(order.address)}
            </p>
            {order.notes && <p className="mt-2 text-sm break-words text-muted">Notes: {order.notes}</p>}
          </section>
        </div>
        <section className="panel">
          <h2 className="text-lg">Receipt</h2>
          <ul className="my-4 grid gap-2 text-sm">
            {order.items.map((item, index) => (
              <li key={index} className="flex items-start gap-2">
                <VegMark isVeg={item.isVeg} />
                <span className="flex-1">
                  {item.quantity} × {item.name}
                </span>
                <span className="tabular-nums">{money(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <PriceBreakdown prices={order} />
          <p className="mt-3 text-sm text-muted">{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Demo payment: no money was taken'}</p>
        </section>
      </div>

      {cancelling && (
        <Dialog title="Cancel this order?" onClose={() => setCancelling(false)}>
          <p className="mb-4 text-muted">The restaurant has not accepted it yet, so you can still cancel.</p>
          <FormError error={cancel.error} />
          <div className="mt-4 flex justify-end gap-2">
            <button className="btn" onClick={() => setCancelling(false)}>
              Keep order
            </button>
            <button
              className="btn btn-danger"
              disabled={cancel.busy}
              onClick={() =>
                cancel.run(async () => {
                  try {
                    setData(await api<OrderData>(`/orders/${order.id}/cancel`, 'POST'));
                    setCancelling(false);
                  } catch (caught) {
                    void reload();
                    throw caught;
                  }
                })
              }
            >
              Cancel order
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function ReviewSection({ order, onSaved }: { order: Order; onSaved: (data: OrderData) => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const { busy, error, run } = useSubmit();

  if (order.review) {
    return (
      <section className="panel">
        <h2 className="text-lg">Your review</h2>
        <p className="mt-2" role="img" aria-label={`${order.review.rating} out of 5 stars`}>
          {'★'.repeat(order.review.rating)}
          <span className="text-line">{'★'.repeat(5 - order.review.rating)}</span>
        </p>
        {order.review.comment && <p className="mt-1 break-words">{order.review.comment}</p>}
      </section>
    );
  }
  return (
    <section className="panel">
      <h2 className="text-lg">How was your food?</h2>
      <form
        className="mt-3 grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => onSaved(await api<OrderData>(`/orders/${order.id}/review`, 'POST', { rating, comment })));
        }}
      >
        <fieldset>
          <legend className="text-sm font-semibold">Rating</legend>
          <div className="flex">
            {[1, 2, 3, 4, 5].map((star) => (
              <label key={star} className="grid size-11 cursor-pointer place-items-center rounded-lg text-3xl has-focus-visible:outline-3">
                <input type="radio" name="rating" className="sr-only" aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`} checked={rating === star} onChange={() => setRating(star)} />
                <span aria-hidden className={star <= rating ? 'text-ink' : 'text-[#b9aec3]'}>
                  {star <= rating ? '★' : '☆'}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="text-sm font-semibold">
          Comment (optional)
          <textarea className="field mt-1 font-normal" rows={3} maxLength={500} value={comment} onChange={(event) => setComment(event.target.value)} />
        </label>
        <FormError error={error} />
        <button className="btn btn-primary justify-self-start" disabled={busy || !rating}>
          Post review
        </button>
      </form>
    </section>
  );
}
