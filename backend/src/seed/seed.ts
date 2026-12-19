import { hashPassword } from '../auth.js';
import { CITY_STATES } from '../constants.js';
import type { Db } from '../db.js';
import { photo, RESTAURANTS, REVIEWS } from './data.js';

/** Shared password for the demo accounts. The README points here. */
export const DEMO_PASSWORD = 'tiffin-demo';
export const DEMO_CUSTOMER = 'customer@example.com';
export const ownerEmail = (index: number) => `owner${index + 1}@example.com`;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const isEmpty = (db: Db) => !db.get('SELECT 1 FROM users LIMIT 1');

export function clear(db: Db): void {
  db.tx(() => {
    for (const table of ['reviews', 'order_events', 'order_items', 'orders', 'favourites', 'menu_items', 'restaurants', 'addresses', 'sessions', 'users']) {
      db.run(`DELETE FROM ${table}`);
    }
  });
}

export async function seed(db: Db, now: number): Promise<void> {
  const customerHash = await hashPassword(DEMO_PASSWORD);
  const ownerHashes = await Promise.all(RESTAURANTS.map(() => hashPassword(DEMO_PASSWORD)));

  db.tx(() => {
    const addUser = (name: string, email: string, phone: string, hash: string, role: string) =>
      db.run('INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)', name, email, phone, hash, role, now).id;

    const customerId = addUser('Ananya Rao', DEMO_CUSTOMER, '9876543210', customerHash, 'customer');
    const home = { label: 'Home', line1: '14, 3rd Cross, 5th Block', line2: 'Near the park', city: 'Bengaluru', state: CITY_STATES.Bengaluru, pincode: '560095' };
    db.run(
      'INSERT INTO addresses (user_id, label, line1, line2, city, state, pincode) VALUES (?, ?, ?, ?, ?, ?, ?)',
      customerId, home.label, home.line1, home.line2, home.city, home.state, home.pincode,
    );

    RESTAURANTS.forEach((restaurant, index) => {
      const ownerId = addUser(restaurant.owner, ownerEmail(index), `98450010${String(index + 10)}`, ownerHashes[index]!, 'owner');
      const { id } = db.run(
        `INSERT INTO restaurants (owner_id, name, description, cuisines, city, area, address, image_url, rating_sum, rating_count,
           price_for_two, delivery_minutes, delivery_fee, min_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ownerId, restaurant.name, restaurant.description, `|${restaurant.cuisines.join('|')}|`, restaurant.city, restaurant.area, restaurant.address,
        photo(restaurant.image, 1200), Math.round(restaurant.rating * restaurant.ratingCount), restaurant.ratingCount,
        restaurant.priceForTwo * 100, restaurant.deliveryMinutes, restaurant.deliveryFee * 100, restaurant.minOrder * 100,
      );
      for (const [category, name, description, price, isVeg, image] of restaurant.menu) {
        db.run(
          'INSERT INTO menu_items (restaurant_id, category, name, description, price, is_veg, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)',
          id, category, name, description, price * 100, isVeg ? 1 : 0, image ? photo(image, 480) : '',
        );
      }
      for (let i = 0; i < 3; i++) {
        const [author, rating, comment] = REVIEWS[(index * 2 + i) % REVIEWS.length]!;
        db.run(
          'INSERT INTO reviews (restaurant_id, author_name, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)',
          id, author, rating, comment, now - (i * 6 + index + 2) * DAY,
        );
      }
    });

    // One past order, so history, reorder and review have something to show straight away.
    const item = db.get<{ id: number; restaurant_id: number; name: string; price: number; is_veg: number; delivery_fee: number }>(
      'SELECT m.id, m.restaurant_id, m.name, m.price, m.is_veg, r.delivery_fee FROM menu_items m JOIN restaurants r ON r.id = m.restaurant_id ORDER BY m.id LIMIT 1',
    )!;
    const placedAt = now - 2 * DAY;
    const subtotal = item.price * 2;
    const tax = Math.round(subtotal * 0.05);
    const order = db.run(
      `INSERT INTO orders (user_id, restaurant_id, status, payment_method, subtotal, delivery_fee, platform_fee, tax, discount, total, address_json,
         idempotency_key, created_at, ready_at) VALUES (?, ?, 'delivered', 'cod', ?, ?, 600, ?, 0, ?, ?, 'seed-order', ?, ?)`,
      customerId, item.restaurant_id, subtotal, item.delivery_fee, tax, subtotal + item.delivery_fee + 600 + tax, JSON.stringify(home), placedAt, placedAt + 20 * 60_000,
    );
    db.run('INSERT INTO order_items (order_id, menu_item_id, name, is_veg, price, quantity) VALUES (?, ?, ?, ?, ?, 2)', order.id, item.id, item.name, item.is_veg, item.price);
    (['placed', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'] as const).forEach((status, step) => {
      db.run('INSERT INTO order_events (order_id, status, at) VALUES (?, ?, ?)', order.id, status, placedAt + step * 6 * 60_000);
    });
  });
}
