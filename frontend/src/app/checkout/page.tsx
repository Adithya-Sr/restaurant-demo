'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AddressForm } from '@/components/address-form';
import { PriceBreakdown } from '@/components/price-breakdown';
import { Dialog, EmptyState, ErrorState, FormError, Loading, Stepper, VegMark } from '@/components/ui';
import { api, toApiError, useApi, useSubmit, type ApiError } from '@/lib/api';
import { MAX_QUANTITY, useCart, type Cart } from '@/lib/cart';
import { addressText, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Address, Order, Quote } from '@/lib/types';

const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

export default function CheckoutPage() {
  const { cart } = useCart();
  const [opening, setOpening] = useState(false);
  if (opening || cart === undefined) return <Loading label={opening ? 'Opening your order' : 'Loading'} />;
  if (!cart) {
    return (
      <EmptyState title="Your cart is empty">
        <p className="mb-4">Find something you like and add it here.</p>
        <Link href="/" className="btn btn-primary">
          Browse restaurants
        </Link>
      </EmptyState>
    );
  }
  return <Checkout cart={cart} onPlaced={() => setOpening(true)} />;
}

/** Asks the server for prices whenever the cart, coupon or address changes. */
function useQuote(cart: Cart, coupon: string, addressId: number | undefined) {
  const body = JSON.stringify({
    restaurantId: cart.restaurant.id,
    items: cart.items.map(({ menuItemId, quantity }) => ({ menuItemId, quantity })),
    coupon,
    addressId,
  });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ body: string; attempt: number; quote?: Quote; error?: ApiError } | null>(null);

  useEffect(() => {
    let current = true;
    api<{ quote: Quote }>('/orders/quote', 'POST', JSON.parse(body)).then(
      ({ quote }) => current && setResult({ body, attempt, quote }),
      (error) => current && setResult({ body, attempt, error: toApiError(error) }),
    );
    return () => {
      current = false;
    };
  }, [body, attempt]);

  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  return { quote: result?.quote, error: result?.error, fresh: result?.body === body && result.attempt === attempt, refresh };
}

function Checkout({ cart, onPlaced }: { cart: Cart; onPlaced: () => void }) {
  const { setQuantity, clear } = useCart();
  const { user } = useSession();
  const router = useRouter();
  const customer = user?.role === 'customer';
  const addresses = useApi<{ items: Address[] }>(customer ? '/addresses' : null);
  const [chosenId, setChosenId] = useState<number>();
  const [addingAddress, setAddingAddress] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [payment, setPayment] = useState('cod');
  const [notes, setNotes] = useState('');
  const [orderKey] = useState(newKey); // stops a repeated submission creating a second order
  const { busy, error, run } = useSubmit();

  const deliverable = addresses.data?.items.filter((address) => address.city === cart.restaurant.city) ?? [];
  const address = deliverable.find((item) => item.id === chosenId) ?? deliverable[0];
  const { quote, error: quoteError, fresh, refresh } = useQuote(cart, coupon, customer ? address?.id : undefined);

  function applyCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCoupon(String(new FormData(event.currentTarget).get('coupon')).trim().toUpperCase());
  }

  const placeOrder = () =>
    run(async () => {
      if (!quote || !address) return;
      try {
        const { order } = await api<{ order: Order }>('/orders', 'POST', {
          restaurantId: cart.restaurant.id,
          items: cart.items.map(({ menuItemId, quantity }) => ({ menuItemId, quantity })),
          coupon,
          addressId: address.id,
          paymentMethod: payment,
          notes,
          idempotencyKey: orderKey,
          expectedTotal: quote.total,
        });
        onPlaced();
        clear();
        router.push(`/orders/${order.id}`);
      } catch (caught) {
        refresh();
        void addresses.reload();
        throw caught;
      }
    });

  const radio = 'flex min-h-11 items-start gap-3 rounded-lg border border-line p-3 has-checked:border-ink has-checked:bg-marigold-soft';
  const blocked = !quote || !fresh || Boolean(quoteError) || quote.issues.length > 0;

  return (
    <>
      <h1 className="text-3xl">Checkout</h1>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="grid min-w-0 gap-6">
          <section className="panel">
            <h2 className="text-lg">
              From{' '}
              <Link href={`/restaurants/${cart.restaurant.id}`} className="link">
                {cart.restaurant.name}
              </Link>
            </h2>
            <ul className="mt-2 divide-y divide-line">
              {cart.items.map((item) => {
                const price = quote?.lines.find((line) => line.menuItemId === item.menuItemId)?.price ?? item.price;
                const unavailable = quote?.issues.some((issue) => issue.menuItemId === item.menuItemId);
                return (
                  <li key={item.menuItemId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <VegMark isVeg={item.isVeg} />
                    <span className="min-w-32 flex-1">
                      {item.name}
                      {unavailable && <span className="block text-sm text-chilli">No longer available</span>}
                    </span>
                    {unavailable ? (
                      <button className="btn btn-danger" onClick={() => setQuantity(item.menuItemId, 0)}>
                        Remove
                      </button>
                    ) : (
                      <>
                        <Stepper name={item.name} quantity={item.quantity} max={MAX_QUANTITY} onChange={(next) => setQuantity(item.menuItemId, next)} />
                        <span className="ml-auto w-20 text-right tabular-nums">{money(price * item.quantity)}</span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {user === null && (
            <section className="panel">
              <h2 className="text-lg">Sign in to order</h2>
              <p className="mt-1 mb-4 text-muted">Your cart will be here when you come back.</p>
              <Link href="/login?next=/checkout" className="btn btn-primary">
                Sign in or create an account
              </Link>
            </section>
          )}
          {user?.role === 'owner' && <p className="panel">You are signed in as a restaurant owner. Use a customer account to order.</p>}

          {customer && (
            <>
              <section className="panel">
                <h2 className="text-lg">Deliver to</h2>
                {!addresses.data && (addresses.error ? <ErrorState error={addresses.error} onRetry={addresses.reload} /> : <Loading />)}
                {addresses.data && (
                  <>
                    {deliverable.length === 0 && <p className="mt-2 text-muted">Add an address in {cart.restaurant.city}. This restaurant only delivers there.</p>}
                    <div role="radiogroup" aria-label="Delivery address" className="my-3 grid gap-2">
                      {deliverable.map((item) => (
                        <label key={item.id} className={radio}>
                          <input type="radio" name="address" className="mt-1 size-4 accent-ink" checked={item.id === address?.id} onChange={() => setChosenId(item.id)} />
                          <span className="min-w-0 break-words font-bold">
                            {item.label}
                            <span className="block text-sm font-normal text-muted">{addressText(item)}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                    <button className="btn" onClick={() => setAddingAddress(true)}>
                      Add an address
                    </button>
                  </>
                )}
                <label className="mt-4 block text-sm font-semibold">
                  Delivery notes (optional)
                  <textarea className="field mt-1 font-normal" rows={2} maxLength={300} value={notes} onChange={(event) => setNotes(event.target.value)} />
                </label>
              </section>

              <section className="panel">
                <h2 className="text-lg">Payment</h2>
                <div role="radiogroup" aria-label="Payment method" className="mt-3 grid gap-2 sm:grid-cols-2">
                  {[
                    ['cod', 'Cash on delivery', 'Pay when your food arrives'],
                    ['demo', 'Demo online payment', 'Simulated: no money is taken'],
                  ].map(([id, label, detail]) => (
                    <label key={id} className={radio}>
                      <input type="radio" name="payment" className="mt-1 size-4 accent-ink" checked={payment === id} onChange={() => setPayment(id)} />
                      <span className="font-bold">
                        {label}
                        <span className="block text-sm font-normal text-muted">{detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>

        <section aria-label="Order total" className="panel lg:sticky lg:top-24">
          <form onSubmit={applyCoupon} className="flex gap-2">
            <input key={coupon} name="coupon" aria-label="Coupon code" placeholder="Coupon code" maxLength={30} defaultValue={coupon} className="field min-w-0 uppercase placeholder:normal-case" />
            <button className="btn">Apply</button>
          </form>
          {coupon && (
            <button className="link mt-2 text-sm" onClick={() => setCoupon('')}>
              Remove {coupon}
            </button>
          )}
          <div className={`mt-5 ${fresh ? '' : 'opacity-50'}`} aria-busy={!fresh}>
            {quote ? <PriceBreakdown prices={quote} /> : !quoteError && <Loading label="Working out the total" />}
          </div>
          {quoteError && <ErrorState error={quoteError} onRetry={refresh} />}
          <div className="mt-4 grid gap-3" aria-live="polite">
            {fresh &&
              quote?.issues.map((issue) => (
                <p key={`${issue.code}${issue.menuItemId ?? ''}`} className="rounded-lg bg-marigold-soft px-3 py-2 text-sm">
                  {issue.message}
                </p>
              ))}
            <FormError error={error} />
            {customer && (
              <button className="btn btn-primary w-full" disabled={busy || blocked || !address} onClick={placeOrder}>
                {busy ? 'Placing order…' : quote ? `Place order, ${money(quote.total)}` : 'Place order'}
              </button>
            )}
          </div>
        </section>
      </div>

      {addingAddress && (
        <Dialog title="Add an address" onClose={() => setAddingAddress(false)}>
          <AddressForm
            defaultCity={cart.restaurant.city}
            onCancel={() => setAddingAddress(false)}
            onSaved={(saved) => {
              addresses.setData({ items: [...(addresses.data?.items ?? []), saved] });
              setChosenId(saved.id);
              setAddingAddress(false);
            }}
          />
        </Dialog>
      )}
    </>
  );
}
