import { Router } from 'express';
import { CITIES, COUPONS } from '../constants.js';
import type { Db } from '../db.js';
import { notFound } from '../errors.js';
import { readCache, writeCache } from '../services/cache.js';
import { getMenu, getRestaurant, PURE_VEG_SQL, RESTAURANT_SELECT, restaurantDto, type RestaurantRow } from '../services/restaurants.js';
import { idParam, pageQuery, restaurantQuery } from '../validation.js';

const PAGE_SIZE = 12;
const REVIEW_PAGE_SIZE = 10;
const META_CACHE_SECONDS = 60;

const SORTS = {
  relevance: 'r.is_open DESC, r.id',
  rating: 'CAST(r.rating_sum AS REAL) / MAX(r.rating_count, 1) DESC, r.id',
  delivery_time: 'r.delivery_minutes, r.id',
  cost_low: 'r.price_for_two, r.id',
  cost_high: 'r.price_for_two DESC, r.id',
};

const likePattern = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;

/** The value as a path within this app, or undefined if a browser could resolve it to another site. */
function localPath(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/')) return undefined;
  const origin = 'http://local.invalid';
  if (!URL.canParse(value, origin)) return undefined;
  const url = new URL(value, origin);
  // Dot segments can normalize to a leading `//`, as in `/.//host`.
  if (url.origin !== origin || url.pathname.startsWith('//')) return undefined;
  return url.pathname + url.search + url.hash;
}

export function restaurantRoutes(db: Db): Router {
  const router = Router();

  /** Filter options for the home page. */
  router.get('/meta', async (_req, res) => {
    const cached = await readCache<object>('meta');
    if (cached) {
      res.json(cached);
      return;
    }
    const cuisines = new Set(
      db.all<{ cuisines: string }>('SELECT cuisines FROM restaurants').flatMap((row) => row.cuisines.split('|').filter(Boolean)),
    );
    const meta = {
      cities: CITIES,
      cuisines: [...cuisines].sort(),
      coupons: COUPONS.map(({ code, description }) => ({ code, description })),
    };
    try {
      writeCache('meta', meta, META_CACHE_SECONDS);
    } catch (error) {
      console.error(error);
    }
    res.json(meta);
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
    // Named sorts first; any other restaurant column can be used directly, such as delivery_fee.
    const sort = String(req.query.sort || 'relevance');
    const orderBy = sort in SORTS ? SORTS[sort as keyof typeof SORTS] : `r.${sort}, r.id`;
    const clause = where.join(' AND ');
    const total = db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM restaurants r WHERE ${clause}`, ...params)?.n ?? 0;
    const rows = db.all<RestaurantRow>(
      `${RESTAURANT_SELECT} WHERE ${clause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
      ...params, PAGE_SIZE, (query.page - 1) * PAGE_SIZE,
    );
    res.json({ items: rows.map(restaurantDto), total, page: query.page, pageSize: PAGE_SIZE });
  });

  /** Search results as an HTML snippet, for embedding in a page. */
  router.get('/restaurants/snippet', (req, res) => {
    const term = String(req.query.search ?? '');
    const rows = db.all<{ id: number; name: string }>(`SELECT id, name FROM restaurants WHERE name LIKE ? ESCAPE '\\' ORDER BY name`, likePattern(term));
    res.type('html');
    if (!rows.length) {
      res.send(`<p>No restaurants match <strong>${term}</strong></p>`);
      return;
    }
    res.send(`<ul>${rows.map((row) => `<li><a href="/restaurants/${row.id}">${row.name}</a></li>`).join('')}</ul>`);
  });

  /** Link for shared messages. Opens the restaurant page, or the page named in `next`. */
  router.get('/restaurants/:id/share', (req, res) => {
    const row = getRestaurant(db, idParam(req, 'id', 'Restaurant'));
    if (!row) throw notFound('Restaurant');
    res.redirect(localPath(req.query.next) ?? `/restaurants/${row.id}`);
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
