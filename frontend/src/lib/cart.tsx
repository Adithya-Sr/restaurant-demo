'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Dialog } from '@/components/ui';

export const MAX_QUANTITY = 20;
const KEY = 'cart';

export interface CartItem {
  menuItemId: number;
  name: string;
  /** For display only. The server prices every order. */
  price: number;
  isVeg: boolean;
  quantity: number;
}

export interface Cart {
  restaurant: { id: number; name: string; city: string };
  items: CartItem[];
}

interface CartApi {
  /** undefined until read from storage, null when empty */
  cart: Cart | null | undefined;
  count: number;
  quantityOf: (menuItemId: number) => number;
  /** Adds one. Asks first when the cart holds another restaurant's food. */
  add: (restaurant: Cart['restaurant'], item: Omit<CartItem, 'quantity'>) => void;
  setQuantity: (menuItemId: number, quantity: number) => void;
  /** Swaps the whole cart, asking first if there is one. */
  replace: (cart: Cart, onDone: () => void) => void;
  clear: () => void;
}

const CartContext = createContext<CartApi | null>(null);

export function useCart(): CartApi {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart needs CartProvider');
  return cart;
}

function readCart(): Cart | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Cart | null;
    const valid =
      Number.isInteger(value?.restaurant?.id) &&
      Array.isArray(value?.items) &&
      value.items.length > 0 &&
      value.items.every((item) => Number.isInteger(item?.menuItemId) && Number.isInteger(item.quantity) && item.quantity > 0 && typeof item.price === 'number');
    return valid ? value : null;
  } catch {
    return null;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart | null | undefined>(undefined);
  const [pending, setPending] = useState<{ cart: Cart; onDone?: () => void } | null>(null);
  // Callers such as replace() may run after an await, holding a stale render's closure.
  const latest = useRef(cart);
  useEffect(() => {
    latest.current = cart;
  }, [cart]);

  useEffect(() => {
    const read = () => setCart(readCart());
    const onStorage = (event: StorageEvent) => {
      if (event.key === KEY || event.key === null) read();
    };
    read();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (cart === undefined) return;
    try {
      if (cart) localStorage.setItem(KEY, JSON.stringify(cart));
      else localStorage.removeItem(KEY);
    } catch {
      // Storage can be blocked or full; the cart still works until the page closes.
    }
  }, [cart]);

  const value: CartApi = {
    cart,
    count: cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
    quantityOf: (menuItemId) => cart?.items.find((item) => item.menuItemId === menuItemId)?.quantity ?? 0,
    add(restaurant, item) {
      if (cart && cart.restaurant.id !== restaurant.id) {
        setPending({ cart: { restaurant, items: [{ ...item, quantity: 1 }] } });
        return;
      }
      const items = cart?.items ?? [];
      const exists = items.some((line) => line.menuItemId === item.menuItemId);
      setCart({
        restaurant,
        items: exists
          ? items.map((line) => (line.menuItemId === item.menuItemId ? { ...item, quantity: Math.min(line.quantity + 1, MAX_QUANTITY) } : line))
          : [...items, { ...item, quantity: 1 }],
      });
    },
    setQuantity(menuItemId, quantity) {
      if (!cart) return;
      const items = cart.items
        .map((line) => (line.menuItemId === menuItemId ? { ...line, quantity: Math.min(quantity, MAX_QUANTITY) } : line))
        .filter((line) => line.quantity > 0);
      setCart(items.length ? { ...cart, items } : null);
    },
    replace(next, onDone) {
      if (latest.current) {
        setPending({ cart: next, onDone });
      } else {
        setCart(next);
        onDone();
      }
    },
    clear: () => setCart(null),
  };

  return (
    <CartContext value={value}>
      {children}
      {pending && (
        <Dialog title="Replace your cart?" onClose={() => setPending(null)}>
          <p className="text-muted">
            Your cart has food from {cart?.restaurant.name ?? 'an earlier visit'}. Continuing removes it and starts a new cart from {pending.cart.restaurant.name}.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button className="btn" onClick={() => setPending(null)}>
              Keep my cart
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setCart(pending.cart);
                setPending(null);
                pending.onDone?.();
              }}
            >
              Replace cart
            </button>
          </div>
        </Dialog>
      )}
    </CartContext>
  );
}
