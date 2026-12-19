import { money } from '@/lib/format';
import type { Order } from '@/lib/types';

type Prices = Pick<Order, 'subtotal' | 'deliveryFee' | 'platformFee' | 'tax' | 'discount' | 'total' | 'coupon'>;

export function PriceBreakdown({ prices }: { prices: Prices }) {
  const rows: [string, number][] = [
    ['Items', prices.subtotal],
    ['Delivery fee', prices.deliveryFee],
    ['Platform fee', prices.platformFee],
    ['Tax (5%)', prices.tax],
  ];
  if (prices.discount) rows.push([`Discount${prices.coupon ? ` (${prices.coupon})` : ''}`, -prices.discount]);
  return (
    <dl className="grid gap-1.5 text-sm tabular-nums">
      {rows.map(([label, amount]) => (
        <div key={label} className="flex justify-between">
          <dt className="text-muted">{label}</dt>
          <dd className={amount < 0 ? 'font-semibold text-leaf' : ''}>{money(amount)}</dd>
        </div>
      ))}
      <div className="mt-1 flex justify-between border-t border-line pt-2 text-base font-bold">
        <dt>Total</dt>
        <dd>{money(prices.total)}</dd>
      </div>
    </dl>
  );
}
