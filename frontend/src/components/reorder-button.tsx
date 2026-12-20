'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, toApiError } from '@/lib/api';
import { useCart, type CartItem } from '@/lib/cart';
import { useToast } from '@/lib/toast';
import type { MenuItem, Order, Restaurant } from '@/lib/types';

/** Rebuilds the cart from a past order at today's menu and prices. */
export function ReorderButton({ order }: { order: Order }) {
  const { replace } = useCart();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function reorder() {
    setBusy(true);
    try {
      const { restaurant, menu } = await api<{ restaurant: Restaurant; menu: MenuItem[] }>(`/restaurants/${order.restaurant.id}`);
      if (!mounted.current) return;
      const items = order.items.flatMap((line): CartItem[] => {
        const item = menu.find((candidate) => candidate.id === line.menuItemId && candidate.isAvailable);
        return item ? [{ menuItemId: item.id, name: item.name, price: item.price, isVeg: item.isVeg, quantity: line.quantity }] : [];
      });
      if (!items.length) {
        toast('None of these dishes are available any more.');
      } else {
        const missing = order.items.length - items.length;
        replace({ restaurant: { id: restaurant.id, name: restaurant.name, city: restaurant.city }, items }, () => {
          if (missing) toast(`${missing} of the dishes in that order ${missing === 1 ? 'is' : 'are'} no longer available.`);
          router.push('/checkout');
        });
      }
    } catch (error) {
      toast(toApiError(error).message);
    }
    setBusy(false);
  }

  return (
    <button className="btn" disabled={busy} onClick={reorder}>
      Order again
    </button>
  );
}
