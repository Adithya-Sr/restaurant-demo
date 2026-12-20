'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useApi } from '@/lib/api';
import { plural } from '@/lib/format';
import type { Meta, Page, Restaurant } from '@/lib/types';
import { RestaurantCard } from './restaurant-card';
import { EmptyState, ErrorState, Loading, Pager } from './ui';

const SORTS = [
  ['', 'Recommended'],
  ['rating', 'Top rated'],
  ['delivery_time', 'Fastest delivery'],
  ['cost_low', 'Cost: low to high'],
  ['cost_high', 'Cost: high to low'],
];

/** Filters live in the URL, so results can be shared and survive a reload. */
export function Discover() {
  const params = useSearchParams();
  const router = useRouter();
  const query = params.toString();
  const meta = useApi<Meta>('/meta');
  const results = useApi<Page<Restaurant>>(`/restaurants${query ? `?${query}` : ''}`);
  const value = (name: string) => params.get(name) ?? '';
  const cuisine = value('cuisine');
  const veg = value('veg') === 'true';

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [name, text] of Object.entries(changes)) {
      if (text) next.set(name, text);
      else next.delete(name);
    }
    const text = next.toString();
    router.replace(text ? `/?${text}` : '/', { scroll: 'page' in changes });
  }

  const chip = 'min-h-11 shrink-0 rounded-full border border-line px-4 text-sm font-semibold hover:bg-mist aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white';

  return (
    <>
      <section className="rounded-2xl bg-marigold px-5 py-8 sm:px-10 sm:py-12">
        <h1 className="max-w-xl text-3xl sm:text-5xl">Good food from kitchens near you</h1>
        <form
          role="search"
          className="mt-6 grid gap-2 sm:grid-cols-[12rem_1fr_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            update({ search: String(new FormData(event.currentTarget).get('search')).trim() });
          }}
        >
          <select aria-label="City" className="field border-ink" value={value('city')} onChange={(event) => update({ city: event.target.value })}>
            <option value="">All cities</option>
            {meta.data?.cities.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </select>
          <input
            key={value('search')}
            type="search"
            name="search"
            aria-label="Search restaurants and dishes"
            placeholder="Search for biryani, pizza or a restaurant"
            maxLength={100}
            defaultValue={value('search')}
            className="field border-ink"
          />
          <button className="btn btn-primary">Search</button>
        </form>
      </section>

      {meta.data && (
        <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
          {meta.data.coupons.map((coupon) => (
            <span key={coupon.code}>
              <strong className="text-ink">{coupon.code}</strong> {coupon.description}
            </span>
          ))}
        </p>
      )}

      <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 py-1.5" role="group" aria-label="Filters">
        <button className={chip} aria-pressed={veg} onClick={() => update({ veg: veg ? '' : 'true' })}>
          Pure veg
        </button>
        {meta.data?.cuisines.map((name) => (
          <button key={name} className={chip} aria-pressed={cuisine === name} onClick={() => update({ cuisine: cuisine === name ? '' : name })}>
            {name}
          </button>
        ))}
      </div>

      <div className="mt-6 mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl" aria-live="polite">
          {results.data ? plural(results.data.total, 'restaurant') : 'Restaurants'}
          {value('city') && ` in ${value('city')}`}
        </h2>
        <label className="flex items-center gap-2 text-sm">
          Sort by
          <select className="field w-auto text-sm" value={value('sort')} onChange={(event) => update({ sort: event.target.value })}>
            {SORTS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {results.error && !results.data && <ErrorState error={results.error} onRetry={results.reload} />}
      {!results.data && !results.error && <Loading label="Finding restaurants" />}
      {results.data?.items.length === 0 && (
        <EmptyState title="No restaurants match">
          <p className="mb-4">Try another dish, or remove some filters.</p>
          <button className="btn" onClick={() => router.replace('/')}>
            Clear filters
          </button>
        </EmptyState>
      )}
      {results.data && (
        <>
          <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {results.data.items.map((restaurant, index) => (
              <li key={restaurant.id}>
                <RestaurantCard restaurant={restaurant} priority={index < 3} />
              </li>
            ))}
          </ul>
          <Pager {...results.data} onPage={(page) => update({ page: String(page) })} />
        </>
      )}
    </>
  );
}
