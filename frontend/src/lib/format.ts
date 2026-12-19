import type { Order, OrderStatus } from './types';

const whole = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

export const money = (paise: number) => (paise % 100 === 0 ? whole : exact).format(paise / 100);

const dateTimeFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const timeFormat = new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });
export const dateTime = (at: number) => dateTimeFormat.format(at);
export const time = (at: number) => timeFormat.format(at);
export const date = (at: number) => dateFormat.format(at);

export const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'Order placed',
  accepted: 'Accepted',
  preparing: 'Being prepared',
  ready: 'Ready for pickup',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Declined by restaurant',
};

export const ORDER_STEPS: OrderStatus[] = ['placed', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'];

export const isFinished = (order: Pick<Order, 'status'>) => ['delivered', 'cancelled', 'rejected'].includes(order.status);

export const addressText = (a: Omit<Order['address'], 'label'>) => [a.line1, a.line2, a.city, `${a.state} ${a.pincode}`].filter(Boolean).join(', ');

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
