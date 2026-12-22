import type { Db } from '../db.js';

interface SummaryRow {
  status: string;
  total: number;
  discount: number;
}

/** Lifetime totals for one customer. Orders that never went ahead are left out. */
export function orderSummary(db: Db, userId: number) {
  const rows = db.all<SummaryRow>('SELECT status, total, discount FROM orders WHERE user_id = ?', userId);
  const counted = rows.filter((order) => order.status !== 'cancelled' && order.status !== 'rejected');
  return {
    orders: counted.length,
    totalSpent: counted.map((order) => order.total).reduce((sum, total) => sum + total, 0),
    totalSaved: counted.reduce((sum, order) => sum + order.discount, 0),
  };
}
