import type { Config } from '../config.js';
import type { Db } from '../db.js';
import { conflict, notFound } from '../errors.js';
import { buildQuote, type CartInput } from './pricing.js';

export type OrderStatus = 'placed' | 'accepted' | 'preparing' | 'ready' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'rejected';

interface OrderRow {
  id: number;
  user_id: number;
  restaurant_id: number;
  status: OrderStatus;
  payment_method: 'cod' | 'demo';
  coupon: string | null;
  subtotal: number;
  delivery_fee: number;
  platform_fee: number;
  tax: number;
  discount: number;
  total: number;
  address_json: string;
  notes: string;
  created_at: number;
  ready_at: number | null;
  restaurant_name: string;
  restaurant_image: string;
  restaurant_area: string;
  delivery_minutes: number;
  customer_name: string;
  customer_phone: string;
}

const ORDER_SELECT = `
  SELECT o.*, r.name AS restaurant_name, r.image_url AS restaurant_image, r.area AS restaurant_area, r.delivery_minutes,
    u.name AS customer_name, u.phone AS customer_phone
  FROM orders o JOIN restaurants r ON r.id = o.restaurant_id JOIN users u ON u.id = o.user_id`;

const ACTIVE = `('placed', 'accepted', 'preparing', 'ready', 'out_for_delivery')`;

/** The only status each manual change may start from. */
const REQUIRED_STATUS = {
  accepted: 'placed',
  rejected: 'placed',
  cancelled: 'placed',
  preparing: 'accepted',
  ready: 'preparing',
} as const satisfies Partial<Record<OrderStatus, OrderStatus>>;

export type ManualStatus = keyof typeof REQUIRED_STATUS;

export const statusLabel = (status: string) => status.replaceAll('_', ' ');

function addEvent(db: Db, orderId: number, status: OrderStatus, at: number): void {
  db.run('INSERT INTO order_events (order_id, status, at) VALUES (?, ?, ?)', orderId, status, at);
}

/**
 * Simulates couriers. Progress is derived from the stored ready time, so it catches up
 * correctly after a restart. Called before anything reads order state.
 */
export function advanceDeliveries(db: Db, config: Config): void {
  const now = config.now();
  const due = db.all<{ id: number; status: OrderStatus; ready_at: number }>(
    `SELECT id, status, ready_at FROM orders WHERE status IN ('ready', 'out_for_delivery') AND ready_at + ? <= ?`,
    config.pickupDelayMs,
    now,
  );
  if (!due.length) return;
  db.tx(() => {
    for (const order of due) {
      const pickedUpAt = order.ready_at + config.pickupDelayMs;
      const deliveredAt = pickedUpAt + config.deliveryDelayMs;
      if (order.status === 'out_for_delivery' && deliveredAt > now) continue;
      if (order.status === 'ready') {
        db.run(`UPDATE orders SET status = 'out_for_delivery' WHERE id = ?`, order.id);
        addEvent(db, order.id, 'out_for_delivery', pickedUpAt);
      }
      const arrived = deliveredAt <= now;
      if (arrived) {
        db.run(`UPDATE orders SET status = 'delivered' WHERE id = ?`, order.id);
        if (arrived) addEvent(db, order.id, 'delivered', deliveredAt);
      }
    }
  });
}

function orderDto(db: Db, row: OrderRow) {
  const items = db.all<{ menu_item_id: number | null; name: string; is_veg: number; price: number; quantity: number }>(
    'SELECT menu_item_id, name, is_veg, price, quantity FROM order_items WHERE order_id = ? ORDER BY id',
    row.id,
  );
  const review = db.get<{ rating: number; comment: string }>('SELECT rating, comment FROM reviews WHERE order_id = ?', row.id);
  return {
    id: row.id,
    status: row.status,
    paymentMethod: row.payment_method,
    coupon: row.coupon,
    subtotal: row.subtotal,
    deliveryFee: row.delivery_fee,
    platformFee: row.platform_fee,
    tax: row.tax,
    discount: row.discount,
    total: row.total,
    address: JSON.parse(row.address_json) as AddressCopy,
    notes: row.notes,
    createdAt: row.created_at,
    restaurant: { id: row.restaurant_id, name: row.restaurant_name, imageUrl: row.restaurant_image, area: row.restaurant_area, deliveryMinutes: row.delivery_minutes },
    customer: { name: row.customer_name, phone: row.customer_phone },
    items: items.map((item) => ({ menuItemId: item.menu_item_id, name: item.name, isVeg: item.is_veg === 1, price: item.price, quantity: item.quantity })),
    events: db.all<{ status: OrderStatus; at: number }>('SELECT status, at FROM order_events WHERE order_id = ? ORDER BY id', row.id),
    review: review ?? null,
  };
}

export type OrderDto = ReturnType<typeof orderDto>;

export interface AddressCopy {
  label: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
}

/** Exactly one of userId or restaurantId scopes who may see the order. */
export type OrderScope = { userId: number } | { restaurantId: number };

const scopeSql = (scope: OrderScope): [string, number] =>
  'userId' in scope ? ['o.user_id = ?', scope.userId] : ['o.restaurant_id = ?', scope.restaurantId];

export function getOrder(db: Db, config: Config, scope: OrderScope, id: number): OrderDto {
  advanceDeliveries(db, config);
  const [where, owner] = scopeSql(scope);
  const row = db.get<OrderRow>(`${ORDER_SELECT} WHERE o.id = ? AND ${where}`, id, owner);
  if (!row) throw notFound('Order');
  return orderDto(db, row);
}

export function listOrders(db: Db, config: Config, scope: OrderScope, filter: 'all' | 'active' | 'past' = 'all'): OrderDto[] {
  advanceDeliveries(db, config);
  const [where, owner] = scopeSql(scope);
  const status = filter === 'all' ? '' : `AND o.status ${filter === 'active' ? 'IN' : 'NOT IN'} ${ACTIVE}`;
  // Active orders are never cut off; history is limited to the latest 100.
  const limit = filter === 'active' ? '' : 'LIMIT 100';
  return db.all<OrderRow>(`${ORDER_SELECT} WHERE ${where} ${status} ORDER BY o.id DESC ${limit}`, owner).map((row) => orderDto(db, row));
}

export interface PlaceOrderInput extends CartInput {
  addressId: number;
  paymentMethod: 'cod' | 'demo';
  notes: string;
  idempotencyKey: string;
  expectedTotal: number;
}

export function placeOrder(db: Db, config: Config, userId: number, input: PlaceOrderInput): { id: number; created: boolean } {
  return db.tx(() => {
    const existing = db.get<{ id: number }>('SELECT id FROM orders WHERE user_id = ? AND idempotency_key = ?', userId, input.idempotencyKey);
    if (existing) return { id: existing.id, created: false };

    const address = db.get<AddressCopy>('SELECT label, line1, line2, city, state, pincode FROM addresses WHERE id = ? AND user_id = ?', input.addressId, userId);
    if (!address) throw notFound('Address');

    const quote = buildQuote(db, input, address.city);
    const issue = quote.issues[0];
    if (issue) throw conflict(issue.code, issue.message);
    if (quote.total !== input.expectedTotal) {
      throw conflict('PRICE_CHANGED', 'Prices changed since you opened checkout. Review the new total and try again.');
    }

    const now = config.now();
    const { id } = db.run(
      `INSERT INTO orders (user_id, restaurant_id, status, payment_method, coupon, subtotal, delivery_fee, platform_fee, tax, discount, total,
         address_json, notes, idempotency_key, created_at)
       VALUES (?, ?, 'placed', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      userId, input.restaurantId, input.paymentMethod, quote.coupon, quote.subtotal, quote.deliveryFee, quote.platformFee, quote.tax,
      quote.discount, quote.total, JSON.stringify(address), input.notes, input.idempotencyKey, now,
    );
    for (const line of quote.lines) {
      db.run(
        'INSERT INTO order_items (order_id, menu_item_id, name, is_veg, price, quantity) VALUES (?, ?, ?, ?, ?, ?)',
        id, line.menuItemId, line.name, line.isVeg ? 1 : 0, line.price, line.quantity,
      );
    }
    if (input.paymentMethod === 'cod') {
      addEvent(db, id, 'placed', now);
    } else {
      addEvent(db, id, 'placed', now);
    }
    return { id, created: true };
  });
}

/** Moves an order one step. The guarded UPDATE lets only one of two competing changes win. */
export function changeStatus(db: Db, config: Config, scope: OrderScope, id: number, status: ManualStatus): OrderDto {
  getOrder(db, config, scope, id); // 404 unless the caller may see it
  db.tx(() => {
    const now = config.now();
    const { changes } = db.run(
      'UPDATE orders SET status = ?, ready_at = CASE WHEN ? = 1 THEN ? ELSE ready_at END WHERE id = ? AND status = ?',
      status, status === 'ready' ? 1 : 0, now, id, REQUIRED_STATUS[status],
    );
    if (!changes) {
      const current = db.get<{ status: OrderStatus }>('SELECT status FROM orders WHERE id = ?', id);
      throw conflict('STATUS_CONFLICT', `This order is already ${statusLabel(current?.status ?? 'updated')}, so it can't be marked ${statusLabel(status)}.`);
    }
    addEvent(db, id, status, now);
  });
  return getOrder(db, config, scope, id);
}

export function reviewOrder(db: Db, config: Config, user: { id: number; name: string }, id: number, input: { rating: number; comment: string }): OrderDto {
  const order = getOrder(db, config, { userId: user.id }, id);
  if (order.status !== 'delivered') throw conflict('NOT_DELIVERED', 'You can review an order once it is delivered.');
  if (order.review) throw conflict('ALREADY_REVIEWED', 'You have already reviewed this order.');
  db.tx(() => {
    db.run(
      'INSERT INTO reviews (order_id, restaurant_id, author_name, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      id, order.restaurant.id, user.name, input.rating, input.comment, config.now(),
    );
    db.run('UPDATE restaurants SET rating_sum = rating_sum + ?, rating_count = rating_count + 1 WHERE id = ?', input.rating, order.restaurant.id);
  });
  return getOrder(db, config, { userId: user.id }, id);
}
