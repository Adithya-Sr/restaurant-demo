import Link from 'next/link';
import { money } from '@/lib/format';
import type { Restaurant } from '@/lib/types';
import { Photo, Rating } from './ui';

export function RestaurantCard({ restaurant, priority }: { restaurant: Restaurant; priority?: boolean }) {
  return (
    <Link href={`/restaurants/${restaurant.id}`} className="group block rounded-xl">
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-mist">
        <Photo src={restaurant.imageUrl} alt="" sizes="(min-width: 1024px) 350px, (min-width: 640px) 50vw, 100vw" priority={priority} />
        {!restaurant.isOpen && <span className="absolute inset-0 grid place-items-center bg-ink/65 font-semibold text-white">Closed right now</span>}
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <h3 className="text-lg leading-snug group-hover:underline">{restaurant.name}</h3>
        <span className="pt-0.5">
          <Rating value={restaurant.rating} />
        </span>
      </div>
      <p className="text-sm text-muted">
        {restaurant.cuisines.join(', ')} in {restaurant.area}, {restaurant.city}
      </p>
      <p className="mt-1 text-sm">
        {restaurant.deliveryMinutes} min, {restaurant.deliveryFee ? `${money(restaurant.deliveryFee)} delivery` : 'free delivery'}
        {restaurant.pureVeg && <span className="font-semibold text-leaf">, pure veg</span>}
      </p>
    </Link>
  );
}
