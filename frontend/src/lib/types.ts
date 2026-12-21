// Mirrors the backend's response shapes. All money is in whole paise.

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'owner';
}

export interface Meta {
  cities: string[];
  cuisines: string[];
  coupons: { code: string; description: string }[];
}

export interface Restaurant {
  id: number;
  name: string;
  description: string;
  cuisines: string[];
  city: string;
  area: string;
  address: string;
  imageUrl: string;
  rating: number | null;
  ratingCount: number;
  priceForTwo: number;
  deliveryMinutes: number;
  deliveryFee: number;
  minOrder: number;
  isOpen: boolean;
  pureVeg: boolean;
}

export interface MenuItem {
  id: number;
  category: string;
  name: string;
  description: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Review {
  id: number;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: number;
}

export interface AddressFields {
  label: string;
  line1: string;
  line2: string;
  city: string;
  pincode: string;
}

export interface Address extends AddressFields {
  id: number;
  state: string;
}

export interface Quote {
  lines: { menuItemId: number; name: string; isVeg: boolean; price: number; quantity: number }[];
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  tax: number;
  discount: number;
  total: number;
  coupon: string | null;
  issues: { code: string; message: string; menuItemId?: number }[];
}

export type OrderStatus = 'placed' | 'accepted' | 'preparing' | 'ready' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'rejected';

export interface Order {
  id: number;
  status: OrderStatus;
  paymentMethod: 'cod' | 'demo';
  coupon: string | null;
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  tax: number;
  discount: number;
  total: number;
  address: Omit<Address, 'id'>;
  notes: string;
  createdAt: number;
  restaurant: { id: number; name: string; imageUrl: string; area: string; deliveryMinutes: number };
  customer: { name: string; phone: string };
  items: { menuItemId: number | null; name: string; isVeg: boolean; price: number; quantity: number }[];
  events: { status: OrderStatus; at: number }[];
  review: { rating: number; comment: string } | null;
}

export interface OrderSummary {
  orders: number;
  totalSpent: number;
  totalSaved: number;
}

export interface OwnerStats {
  ordersToday: number;
  deliveredToday: number;
  revenueToday: number;
  waiting: number;
  inProgress: number;
}
