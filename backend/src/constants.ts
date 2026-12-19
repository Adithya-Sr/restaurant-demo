export const CITY_STATES = {
  Bengaluru: 'Karnataka',
  Mumbai: 'Maharashtra',
  Delhi: 'Delhi',
  Hyderabad: 'Telangana',
} as const;

export type City = keyof typeof CITY_STATES;
export const CITIES = Object.keys(CITY_STATES) as [City, ...City[]];

// All money is in whole paise.
export const PLATFORM_FEE = 600;
export const TAX_PERCENT = 5;
export const MAX_ITEM_QUANTITY = 20;

export interface Coupon {
  code: string;
  description: string;
  minSubtotal: number;
  kind: 'percent' | 'flat' | 'free_delivery';
  value: number;
  maxDiscount?: number;
}

export const COUPONS: Coupon[] = [
  { code: 'TASTY50', description: '50% off up to ₹100 on orders above ₹199', minSubtotal: 19900, kind: 'percent', value: 50, maxDiscount: 10000 },
  { code: 'SAVE10', description: '10% off up to ₹150 on orders above ₹149', minSubtotal: 14900, kind: 'percent', value: 10, maxDiscount: 15000 },
  { code: 'FLAT75', description: '₹75 off on orders above ₹499', minSubtotal: 49900, kind: 'flat', value: 7500 },
  { code: 'FREEDEL', description: 'Free delivery on orders above ₹299', minSubtotal: 29900, kind: 'free_delivery', value: 0 },
];
