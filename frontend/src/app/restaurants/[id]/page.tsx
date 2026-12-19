'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { EmptyState, ErrorState, Loading, Pager, Photo, Rating, Stepper, VegMark } from '@/components/ui';
import { api, toApiError, useApi } from '@/lib/api';
import { MAX_QUANTITY, useCart } from '@/lib/cart';
import { date, money, plural } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useToast } from '@/lib/toast';
import type { MenuItem, Page, Restaurant, Review } from '@/lib/types';

export default function RestaurantPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<{ restaurant: Restaurant; menu: MenuItem[] }>(`/restaurants/${id}`);
  const [vegOnly, setVegOnly] = useState(false);
  const { cart, count } = useCart();

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading label="Opening the menu" />;

  const { restaurant } = data;
  const menu = vegOnly ? data.menu.filter((item) => item.isVeg) : data.menu;
  const categories = [...new Set(menu.map((item) => item.category))];
  const subtotal = cart?.items.reduce((sum, item) => sum + item.price * item.quantity, 0) ?? 0;

  return (
    <>
      <div className="relative h-44 overflow-hidden rounded-2xl bg-mist sm:h-72">
        <Photo src={restaurant.imageUrl} alt={`Food from ${restaurant.name}`} sizes="(min-width: 1152px) 1120px, 100vw" priority />
      </div>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-3xl sm:text-4xl">{restaurant.name}</h1>
          <p className="mt-2">{restaurant.description}</p>
          <p className="mt-1 text-sm text-muted">
            {restaurant.address}, {restaurant.city}
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
            <Rating value={restaurant.rating} count={restaurant.ratingCount} />
            <span>{restaurant.deliveryMinutes} min</span>
            <span>{restaurant.deliveryFee ? `${money(restaurant.deliveryFee)} delivery` : 'Free delivery'}</span>
            <span>{money(restaurant.minOrder)} minimum</span>
            <span>{money(restaurant.priceForTwo)} for two</span>
          </p>
        </div>
        <FavouriteButton restaurantId={restaurant.id} />
      </div>
      {!restaurant.isOpen && (
        <p role="status" className="mt-5 rounded-lg bg-marigold-soft px-4 py-3 font-semibold">
          Closed right now. You can look through the menu, but ordering is paused.
        </p>
      )}

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <div className="sticky top-16 z-20 -mx-4 flex items-center gap-1 overflow-x-auto border-b border-line bg-white px-4 py-2">
            <label className="mr-2 flex min-h-11 shrink-0 items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-5 accent-leaf" checked={vegOnly} onChange={(event) => setVegOnly(event.target.checked)} />
              Veg only
            </label>
            <nav aria-label="Menu sections" className="flex">
              {categories.map((category, index) => (
                <a key={category} href={`#section-${index}`} className="shrink-0 rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-mist hover:text-ink">
                  {category}
                </a>
              ))}
            </nav>
          </div>

          {categories.length === 0 && (
            <div className="mt-6">
              <EmptyState title={vegOnly ? 'No vegetarian dishes here' : 'This menu is empty'} />
            </div>
          )}
          {categories.map((category, index) => (
            <section key={category} id={`section-${index}`} className="pt-7">
              <h2 className="text-xl">{category}</h2>
              <ul className="divide-y divide-line">
                {menu
                  .filter((item) => item.category === category)
                  .map((item) => (
                    <MenuRow key={item.id} item={item} restaurant={restaurant} />
                  ))}
              </ul>
            </section>
          ))}
          <Reviews restaurantId={restaurant.id} />
        </div>

        <aside aria-label="Your cart" className="panel sticky top-24 hidden lg:block">
          <h2 className="text-lg">Your cart</h2>
          {cart ? (
            <>
              <p className="text-sm text-muted">From {cart.restaurant.name}</p>
              <ul className="my-4 grid max-h-72 gap-2 overflow-y-auto text-sm">
                {cart.items.map((item) => (
                  <li key={item.menuItemId} className="flex justify-between gap-3">
                    <span>
                      {item.quantity} × {item.name}
                    </span>
                    <span className="tabular-nums">{money(item.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <Link href="/checkout" className="btn btn-primary w-full">
                Checkout, {money(subtotal)}
              </Link>
              <p className="mt-2 text-center text-xs text-muted">Fees and tax are shown next.</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">Add a dish to get started.</p>
          )}
        </aside>
      </div>

      {cart && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white p-3 lg:hidden">
          <Link href="/checkout" className="btn btn-primary w-full justify-between">
            <span>{plural(count, 'item')}</span>
            <span>View cart, {money(subtotal)}</span>
          </Link>
        </div>
      )}
    </>
  );
}

function MenuRow({ item, restaurant }: { item: MenuItem; restaurant: Restaurant }) {
  const { add, quantityOf, setQuantity } = useCart();
  const { user } = useSession();
  const quantity = quantityOf(item.id);
  return (
    <li className="flex items-start justify-between gap-4 py-5">
      <div className="min-w-0">
        <VegMark isVeg={item.isVeg} />
        <h3 className="mt-1">{item.name}</h3>
        <p className="font-semibold tabular-nums">{money(item.price)}</p>
        <p className="mt-1 max-w-md text-sm text-muted">{item.description}</p>
      </div>
      <div className="flex w-28 shrink-0 flex-col items-center gap-2 sm:w-32">
        {item.imageUrl && (
          <div className={`relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-mist ${item.isAvailable ? '' : 'opacity-50 grayscale'}`}>
            <Photo src={item.imageUrl} alt="" sizes="128px" />
          </div>
        )}
        {quantity > 0 ? (
          <Stepper name={item.name} quantity={quantity} max={item.isAvailable && restaurant.isOpen ? MAX_QUANTITY : quantity} onChange={(next) => setQuantity(item.id, next)} />
        ) : item.isAvailable ? (
          <button
            className="btn w-full border-ink"
            aria-label={`Add ${item.name}`}
            disabled={!restaurant.isOpen || user?.role === 'owner'}
            onClick={() =>
              add({ id: restaurant.id, name: restaurant.name, city: restaurant.city }, { menuItemId: item.id, name: item.name, price: item.price, isVeg: item.isVeg })
            }
          >
            Add
          </button>
        ) : (
          <span className="py-2 text-sm text-muted">Unavailable</span>
        )}
      </div>
    </li>
  );
}

function FavouriteButton({ restaurantId }: { restaurantId: number }) {
  const { user } = useSession();
  const toast = useToast();
  const favourites = useApi<{ items: Restaurant[] }>(user?.role === 'customer' ? '/favourites' : null);
  const [busy, setBusy] = useState(false);
  if (!favourites.data) return null;
  const saved = favourites.data.items.some((restaurant) => restaurant.id === restaurantId);
  return (
    <button
      className="btn"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api(`/favourites/${restaurantId}`, saved ? 'DELETE' : 'PUT');
          await favourites.reload();
        } catch (error) {
          toast(toApiError(error).message);
        }
        setBusy(false);
      }}
    >
      <span aria-hidden className={saved ? 'text-chilli' : ''}>
        {saved ? '♥' : '♡'}
      </span>
      {saved ? 'Remove from favourites' : 'Add to favourites'}
    </button>
  );
}

function Reviews({ restaurantId }: { restaurantId: number }) {
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<Page<Review>>(`/restaurants/${restaurantId}/reviews?page=${page}`);
  return (
    <section className="mt-12 border-t border-line pt-8">
      <h2 className="text-xl">Recent reviews</h2>
      {!data && (error ? <ErrorState error={error} onRetry={reload} /> : <Loading />)}
      {data?.items.length === 0 && <p className="mt-2 text-muted">No written reviews yet.</p>}
      <ul className="divide-y divide-line">
        {data?.items.map((review) => (
          <li key={review.id} className="py-4">
            <p className="flex items-center gap-3 text-sm">
              <strong>{review.authorName}</strong>
              <Rating value={review.rating} />
              <span className="text-muted">{date(review.createdAt)}</span>
            </p>
            {review.comment && <p className="mt-1 break-words" dangerouslySetInnerHTML={{ __html: review.comment.replaceAll('\n', '<br />') }} />}
          </li>
        ))}
      </ul>
      {data && <Pager {...data} onPage={setPage} />}
    </section>
  );
}
