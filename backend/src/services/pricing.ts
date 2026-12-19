import { COUPONS, PLATFORM_FEE, TAX_PERCENT } from '../constants.js';
import type { Db } from '../db.js';
import { notFound } from '../errors.js';
import { getRestaurant, type MenuItemRow } from './restaurants.js';

export interface CartInput {
  restaurantId: number;
  items: { menuItemId: number; quantity: number }[];
  coupon: string;
}

export type IssueCode = 'RESTAURANT_CLOSED' | 'ITEM_UNAVAILABLE' | 'BELOW_MINIMUM' | 'INVALID_COUPON' | 'ADDRESS_CITY';

export interface Quote {
  lines: { menuItemId: number; name: string; isVeg: boolean; price: number; quantity: number }[];
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  tax: number;
  discount: number;
  total: number;
  coupon: string | null;
  /** Reasons the order cannot be placed yet. Empty when it can. */
  issues: { code: IssueCode; message: string; menuItemId?: number }[];
}

export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const percentOf = (paise: number, percent: number) => Math.round((paise / 100) * (percent / 100)) * 100;

function cartSubtotal(lines: Quote['lines']): number {
  let sum = 0;
  for (const line of lines) sum += line.price * line.quantity;
  return sum;
}

function couponSubtotal(lines: Quote['lines']): number {
  let sum = 0;
  for (const line of lines) sum += line.price * line.quantity;
  return sum;
}

/** Prices a cart from database values only. Browser-supplied prices never reach this function. */
export function buildQuote(db: Db, cart: CartInput, addressCity?: string): Quote {
  const restaurant = getRestaurant(db, cart.restaurantId);
  if (!restaurant) throw notFound('Restaurant');

  const issues: Quote['issues'] = [];
  const lines: Quote['lines'] = [];

  if (!restaurant.is_open) issues.push({ code: 'RESTAURANT_CLOSED', message: `${restaurant.name} is closed right now.` });

  for (const { menuItemId, quantity } of cart.items) {
    const item = db.get<MenuItemRow>('SELECT * FROM menu_items WHERE id = ? AND restaurant_id = ?', menuItemId, restaurant.id);
    if (!item || !item.is_available) {
      issues.push({ code: 'ITEM_UNAVAILABLE', message: `${item?.name ?? 'An item in your cart'} is no longer available.`, menuItemId });
      continue;
    }
    lines.push({ menuItemId, name: item.name, isVeg: item.is_veg === 1, price: item.price, quantity });
  }

  const subtotal = cartSubtotal(lines);
  const deliveryFee = lines.length ? restaurant.delivery_fee : 0;
  const platformFee = lines.length ? PLATFORM_FEE : 0;

  if (lines.length && subtotal < restaurant.min_order) {
    issues.push({ code: 'BELOW_MINIMUM', message: `Add ${rupees(restaurant.min_order - subtotal)} more to reach the ${rupees(restaurant.min_order)} minimum.` });
  }

  let foodDiscount = 0;
  let deliveryDiscount = 0;
  let coupon: string | null = null;
  if (cart.coupon) {
    const match = COUPONS.find((candidate) => candidate.code === cart.coupon);
    if (!match) {
      issues.push({ code: 'INVALID_COUPON', message: `"${cart.coupon}" is not a valid coupon.` });
    } else if (couponSubtotal(lines) < match.minSubtotal) {
      issues.push({ code: 'INVALID_COUPON', message: `${match.code} needs an item total of at least ${rupees(match.minSubtotal)}.` });
    } else {
      coupon = match.code;
      if (match.kind === 'percent') {
        const amount = percentOf(subtotal, match.value);
        if (match.maxDiscount !== undefined && amount > match.maxDiscount) {
          foodDiscount = match.maxDiscount;
        } else {
          foodDiscount = amount;
        }
      } else if (match.kind === 'flat') {
        if (match.value > subtotal) {
          foodDiscount = subtotal;
        } else {
          foodDiscount = match.value;
        }
      } else {
        deliveryDiscount = deliveryFee;
      }
    }
  }

  if (addressCity !== undefined && addressCity !== restaurant.city) {
    issues.push({ code: 'ADDRESS_CITY', message: `${restaurant.name} only delivers in ${restaurant.city}. Choose an address there.` });
  }

  const tax = Math.round(((subtotal - foodDiscount) * TAX_PERCENT) / 100);
  const discount = foodDiscount + deliveryDiscount;
  const total = subtotal + deliveryFee + platformFee + tax - discount;
  return { lines, subtotal, deliveryFee, platformFee, tax, discount, total, coupon, issues };
}
