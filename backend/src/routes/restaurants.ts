import { Router } from 'express';
import { CITIES, COUPONS } from '../constants.js';
import type { Db } from '../db.js';
import { notFound } from '../errors.js';
import { getMenu, getRestaurant, PURE_VEG_SQL, RESTAURANT_SELECT, restaurantDto, type RestaurantRow } from '../services/restaurants.js';
import { idParam, pageQuery, restaurantQuery } from '../validation.js';

const PAGE_SIZE = 12;
const REVIEW_PAGE_SIZE = 10;

const SORTS = {
  relevance: 'r.is_open DESC, r.id',
  rating: 'CAST(r.rating_sum AS REAL) / MAX(r.rating_count, 1) DESC, r.id',
  delivery_time: 'r.delivery_minutes, r.id',
  cost_low: 'r.price_for_two, r.id',
  cost_high: 'r.price_for_two DESC, r.id',
};

const likePattern = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;

export function restaurantRoutes(db: Db): Router {
  const router = Router();

  /** Filter options for the home page. */
  router.get('/meta', (_req, res) => {
    const cuisines = new Set(
      db.all<{ cuisines: string }>('SELECT cuisines FROM restaurants').flatMap((row) => row.cuisines.split('|').filter(Boolean)),
    );
    res.json({
      cities: CITIES,
      cuisines: [...cuisines].sort(),
      coupons: COUPONS.map(({ code, description }) => ({ code, description })),
    });
  });

  router.get('/restaurants', (req, res) => {
    const query = restaurantQuery.parse(req.query);
    const where: string[] = ['1 = 1'];
    const params: string[] = [];
    if (query.city) {
      where.push('r.city = ?');
      params.push(query.city);
    }
    if (query.cuisine) {
      where.push(`r.cuisines LIKE ? ESCAPE '\\'`);
      params.push(likePattern(`|${query.cuisine}|`));
    }
    if (query.veg) where.push(PURE_VEG_SQL);
    if (query.search) {
      const pattern = likePattern(query.search);
      where.push(`(r.name LIKE ? ESCAPE '\\' OR r.cuisines LIKE ? ESCAPE '\\'
        OR EXISTS (SELECT 1 FROM menu_items m WHERE m.restaurant_id = r.id AND m.name LIKE ? ESCAPE '\\'))`);
      params.push(pattern, pattern, pattern);
    }
    const clause = where.join(' AND ');
    const total = db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM restaurants r WHERE ${clause}`, ...params)?.n ?? 0;
    const rows = db.all<RestaurantRow>(
      `${RESTAURANT_SELECT} WHERE ${clause} ORDER BY ${SORTS[query.sort]} LIMIT ? OFFSET ?`,
      ...params, PAGE_SIZE, (query.page - 1) * PAGE_SIZE,
    );
    res.json({ items: rows.map(restaurantDto), total, page: query.page, pageSize: PAGE_SIZE });
  });

  router.get('/restaurants/:id', (req, res) => {
    const row = getRestaurant(db, idParam(req, 'id', 'Restaurant'));
    if (!row) throw notFound('Restaurant');
    res.json({ restaurant: restaurantDto(row), menu: getMenu(db, row.id) });
  });

  router.get('/restaurants/:id/reviews', (req, res) => {
    const id = idParam(req, 'id', 'Restaurant');
    if (!getRestaurant(db, id)) throw notFound('Restaurant');
    const { page } = pageQuery.parse(req.query);
    const total = db.get<{ n: number }>('SELECT COUNT(*) AS n FROM reviews WHERE restaurant_id = ?', id)?.n ?? 0;
    const items = db.all(
      `SELECT id, author_name AS authorName, rating, comment, created_at AS createdAt FROM reviews
       WHERE restaurant_id = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      id, REVIEW_PAGE_SIZE, (page - 1) * REVIEW_PAGE_SIZE,
    );
    res.json({ items, total, page, pageSize: REVIEW_PAGE_SIZE });
  });

  return router;
}
