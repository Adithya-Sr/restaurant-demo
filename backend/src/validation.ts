import type { Request } from 'express';
import { z } from 'zod';
import { CITIES, MAX_ITEM_QUANTITY } from './constants.js';
import { notFound } from './errors.js';

const text = (label: string, max: number) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} must be at most ${max} characters`);

const optionalText = (label: string, max: number) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`).default('');

const paise = (label: string, min: number) =>
  z.number({ error: `${label} must be a number` }).int(`${label} must be a whole number of paise`).min(min, `${label} is too low`).max(10_000_000, `${label} is too high`);

const city = z.enum(CITIES, { error: `City must be one of ${CITIES.join(', ')}` });

export const registerBody = z.object({
  name: text('Name', 80),
  email: z.string({ error: 'Email is required' }).trim().toLowerCase().max(200, 'Email is too long').pipe(z.email('Enter a valid email address')),
  phone: z
    .string({ error: 'Phone is required' })
    .transform((value) => value.replace(/[\s-]/g, '').replace(/^\+91/, ''))
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number')),
  password: z.string({ error: 'Password is required' }).min(8, 'Password must be at least 8 characters').max(200, 'Password is too long'),
});

export const loginBody = z.object({
  email: z.string({ error: 'Email is required' }).trim().min(1, 'Email is required').max(200, 'Email is too long'),
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(200, 'Password is too long'),
});

export const addressBody = z.object({
  label: text('Label', 30),
  line1: text('Address', 150).regex(/^([^<>]+\s*)+$/, 'Address cannot contain < or >'),
  line2: optionalText('Landmark', 150),
  city,
  pincode: z.string({ error: 'PIN code is required' }).trim().regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code'),
});

export const restaurantQuery = z.object({
  city: city.optional(),
  search: z.string().trim().max(100).default(''),
  cuisine: z.string().trim().max(50).default(''),
  veg: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  sort: z.enum(['', 'relevance', 'rating', 'delivery_time', 'cost_low', 'cost_high', 'delivery_fee']).default('').transform((value) => value || 'relevance'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const pageQuery = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1) });

const cartFields = {
  restaurantId: z.number().int().positive(),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int('Quantity must be a whole number').min(1, 'Quantity must be at least 1').max(MAX_ITEM_QUANTITY, `You can order at most ${MAX_ITEM_QUANTITY} of one item`),
      }),
    )
    .min(1, 'Your cart is empty')
    .max(50, 'Your cart has too many different items')
    .refine((items) => new Set(items.map((item) => item.menuItemId)).size === items.length, 'Each item can be listed only once'),
  coupon: z.string().trim().toUpperCase().max(30).default(''),
};

export const quoteBody = z.object({ ...cartFields, addressId: z.number().int().positive().optional() });

export const orderBody = z.object({
  ...cartFields,
  addressId: z.number({ error: 'Choose a delivery address' }).int().positive(),
  paymentMethod: z.enum(['cod', 'demo'], { error: 'Choose a payment method' }),
  notes: optionalText('Delivery notes', 300),
  idempotencyKey: z.string().min(8).max(100),
  /** The total the customer saw. The order is refused if it no longer matches. */
  expectedTotal: z.number().int().nonnegative(),
});

export const reviewBody = z.object({
  rating: z.number({ error: 'Choose a rating' }).int().min(1, 'Choose a rating').max(5),
  comment: optionalText('Comment', 500),
});

export const ownerRestaurantBody = z
  .object({
    isOpen: z.boolean(),
    description: text('Description', 300),
    deliveryFee: paise('Delivery fee', 0),
    minOrder: paise('Minimum order', 0),
    deliveryMinutes: z.number({ error: 'Delivery time must be a number' }).int('Delivery time must be whole minutes').min(5, 'Delivery time must be at least 5 minutes').max(180, 'Delivery time must be at most 180 minutes'),
  })
  .partial();

const menuFields = z.object({
  category: text('Category', 50),
  name: text('Name', 80),
  description: z.string().trim().max(300, 'Description must be at most 300 characters'),
  price: paise('Price', 100),
  isVeg: z.boolean(),
  isAvailable: z.boolean(),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === '' || /^https:\/\/images\.unsplash\.com\/\S+$/.test(value), 'Use an https://images.unsplash.com/ link, or leave this blank'),
});

export const menuCreateBody = menuFields.extend({
  description: menuFields.shape.description.default(''),
  isAvailable: z.boolean().default(true),
  imageUrl: menuFields.shape.imageUrl.default(''),
});
export const menuUpdateBody = menuFields.partial();

export const ownerOrdersQuery = z.object({ scope: z.enum(['active', 'past']).default('active') });
export const ownerStatusBody = z.object({ status: z.enum(['accepted', 'rejected', 'preparing', 'ready']) });

/** Reads a numeric route parameter. Anything that cannot be an id is simply not found. */
export function idParam(req: Request, name: string, what: string): number {
  const raw = req.params[name];
  if (typeof raw !== 'string' || !/^[1-9]\d{0,14}$/.test(raw)) throw notFound(what);
  return Number(raw);
}
