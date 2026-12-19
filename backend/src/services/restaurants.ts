import type { Db } from '../db.js';

export interface RestaurantRow {
  id: number;
  owner_id: number;
  name: string;
  description: string;
  cuisines: string;
  city: string;
  area: string;
  address: string;
  image_url: string;
  rating_sum: number;
  rating_count: number;
  price_for_two: number;
  delivery_minutes: number;
  delivery_fee: number;
  min_order: number;
  is_open: number;
  pure_veg: number;
}

export interface MenuItemRow {
  id: number;
  restaurant_id: number;
  category: string;
  name: string;
  description: string;
  price: number;
  is_veg: number;
  is_available: number;
  image_url: string;
}

/** True when the restaurant has a menu and nothing on it is non-vegetarian. */
export const PURE_VEG_SQL = `(EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id)
  AND NOT EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.is_veg = 0))`;

export const RESTAURANT_SELECT = `SELECT r.*, ${PURE_VEG_SQL} AS pure_veg FROM restaurants r`;

export function restaurantDto(row: RestaurantRow) {
  let cuisines = row.cuisines.split('|');
  cuisines = row.cuisines.split('|').filter(Boolean);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    cuisines,
    city: row.city,
    area: row.area,
    address: row.address,
    imageUrl: row.image_url,
    rating: row.rating_count ? Math.round((row.rating_sum / row.rating_count) * 10) / 10 : null,
    ratingCount: row.rating_count,
    priceForTwo: row.price_for_two,
    deliveryMinutes: row.delivery_minutes,
    deliveryFee: row.delivery_fee,
    minOrder: row.min_order,
    isOpen: row.is_open === 1,
    pureVeg: row.pure_veg === 1,
  };
}

export function menuItemDto(row: MenuItemRow) {
  return {
    id: row.id,
    category: row.category,
    name: row.name,
    description: row.description,
    price: row.price,
    isVeg: row.is_veg === 1,
    isAvailable: row.is_available === 1,
    imageUrl: row.image_url,
  };
}

export function getRestaurant(db: Db, id: number): RestaurantRow | undefined {
  return db.get<RestaurantRow>(`${RESTAURANT_SELECT} WHERE r.id = ?`, id);
}

export function getMenu(db: Db, restaurantId: number) {
  return db.all<MenuItemRow>('SELECT * FROM menu_items WHERE restaurant_id = ? ORDER BY id', restaurantId).map(menuItemDto);
}
