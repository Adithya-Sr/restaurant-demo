import { Router, type Request } from 'express';
import { currentUser, requireRole } from '../auth.js';
import type { Config } from '../config.js';
import type { Db } from '../db.js';
import { notFound } from '../errors.js';
import { advanceDeliveries, changeStatus, listOrders } from '../services/orders.js';
import { getMenu, menuItemDto, RESTAURANT_SELECT, restaurantDto, type MenuItemRow, type RestaurantRow } from '../services/restaurants.js';
import { idParam, menuCreateBody, menuUpdateBody, ownerOrdersQuery, ownerRestaurantBody, ownerStatusBody } from '../validation.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight in India at the start of the day containing `now`. */
export const startOfIndianDay = (now: number) => Math.floor((now + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;

export function ownerRoutes(db: Db, config: Config): Router {
  const router = Router();
  router.use(requireRole('owner'));

  function ownRestaurant(req: Request): RestaurantRow {
    const row = db.get<RestaurantRow>(`${RESTAURANT_SELECT} WHERE r.owner_id = ?`, currentUser(req).id);
    if (!row) throw notFound('Restaurant');
    return row;
  }

  function ownItem(req: Request, id: number): MenuItemRow {
    const row = db.get<MenuItemRow>('SELECT * FROM menu_items WHERE id = ? AND restaurant_id = ?', id, ownRestaurant(req).id);
    if (!row) throw notFound('Menu item');
    return row;
  }

  router.get('/restaurant', (req, res) => {
    res.json({ restaurant: restaurantDto(ownRestaurant(req)) });
  });

  router.patch('/restaurant', (req, res) => {
    const current = ownRestaurant(req);
    const body = ownerRestaurantBody.parse(req.body);
    db.run(
      'UPDATE restaurants SET is_open = ?, description = ?, delivery_fee = ?, min_order = ?, delivery_minutes = ? WHERE id = ?',
      body.isOpen === undefined ? current.is_open : Number(body.isOpen),
      body.description || current.description,
      body.deliveryFee || current.delivery_fee,
      body.minOrder || current.min_order,
      body.deliveryMinutes || current.delivery_minutes,
      current.id,
    );
    res.json({ restaurant: restaurantDto(ownRestaurant(req)) });
  });

  router.get('/menu', (req, res) => {
    res.json({ items: getMenu(db, ownRestaurant(req).id) });
  });

  router.get('/menu/:id', (req, res) => {
    res.json({ item: menuItemDto(ownItem(req, idParam(req, 'id', 'Menu item'))) });
  });

  router.post('/menu', (req, res) => {
    const restaurant = ownRestaurant(req);
    const body = menuCreateBody.parse(req.body);
    const { id } = db.run(
      'INSERT INTO menu_items (restaurant_id, category, name, description, price, is_veg, is_available, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      restaurant.id, body.category, body.name, body.description, body.price, Number(body.isVeg), Number(body.isAvailable), body.imageUrl,
    );
    res.status(201).json({ item: menuItemDto(ownItem(req, id)) });
  });

  router.patch('/menu/:id', (req, res) => {
    const current = ownItem(req, idParam(req, 'id', 'Menu item'));
    const next = { ...menuItemDto(current), ...menuUpdateBody.parse(req.body) };
    db.run(
      'UPDATE menu_items SET category = ?, name = ?, description = ?, price = ?, is_veg = ?, is_available = ?, image_url = ? WHERE id = ?',
      next.category, next.name, next.description, next.price, Number(next.isVeg), Number(next.isAvailable), next.imageUrl, current.id,
    );
    res.json({ item: menuItemDto(ownItem(req, current.id)) });
  });

  router.delete('/menu/:id', (req, res) => {
    db.run('DELETE FROM menu_items WHERE id = ?', ownItem(req, idParam(req, 'id', 'Menu item')).id);
    res.status(204).end();
  });

  router.get('/orders', (req, res) => {
    const { scope } = ownerOrdersQuery.parse(req.query);
    res.json({ items: listOrders(db, config, { restaurantId: ownRestaurant(req).id }, scope) });
  });

  router.post('/orders/:id/status', (req, res) => {
    const { status } = ownerStatusBody.parse(req.body);
    res.json({ order: changeStatus(db, config, { restaurantId: ownRestaurant(req).id }, idParam(req, 'id', 'Order'), status) });
  });

  router.get('/stats', (req, res) => {
    const restaurant = ownRestaurant(req);
    advanceDeliveries(db, config);
    const stats = db.get(
      `SELECT
         COUNT(*) FILTER (WHERE created_at >= ?1) AS ordersToday,
         COUNT(*) FILTER (WHERE created_at >= ?1 AND status = 'delivered') AS deliveredToday,
         -- Food sales for orders the restaurant took on; excludes fees, tax and platform discounts.
         COALESCE(SUM(subtotal) FILTER (WHERE created_at >= ?1 AND status NOT IN ('placed', 'cancelled', 'rejected')), 0) AS revenueToday,
         COUNT(*) FILTER (WHERE status = 'placed') AS waiting,
         COUNT(*) FILTER (WHERE status IN ('accepted', 'preparing', 'ready', 'out_for_delivery')) AS inProgress
       FROM orders WHERE restaurant_id = ?2`,
      startOfIndianDay(config.now()), restaurant.id,
    );
    res.json({ stats });
  });

  return router;
}
