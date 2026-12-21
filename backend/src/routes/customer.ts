import { Router, type Request } from 'express';
import { currentUser, requireRole } from '../auth.js';
import type { Config } from '../config.js';
import { CITY_STATES } from '../constants.js';
import type { Db } from '../db.js';
import { notFound } from '../errors.js';
import { changeStatus, getOrder, listOrders, placeOrder, reviewOrder, type AddressCopy } from '../services/orders.js';
import { buildQuote } from '../services/pricing.js';
import { getRestaurant, RESTAURANT_SELECT, restaurantDto, type RestaurantRow } from '../services/restaurants.js';
import { addressBody, addressQuery, idParam, orderBody, quoteBody, reviewBody } from '../validation.js';

const ADDRESS_COLUMNS = 'id, label, line1, line2, city, state, pincode';

export function customerRoutes(db: Db, config: Config): Router {
  const router = Router();
  const userId = (req: Request) => currentUser(req).id;

  function getAddress(req: Request, id: number) {
    const address = db.get<AddressCopy & { id: number }>(`SELECT ${ADDRESS_COLUMNS} FROM addresses WHERE id = ? AND user_id = ?`, id, userId(req));
    if (!address) throw notFound('Address');
    return address;
  }

  // Prices can be shown before signing in; only a saved address needs an account.
  router.post('/orders/quote', (req, res) => {
    const body = quoteBody.parse(req.body);
    const city = body.addressId === undefined ? undefined : getAddress(req, body.addressId).city;
    res.json({ quote: buildQuote(db, body, city) });
  });

  router.use(['/addresses', '/favourites', '/orders'], requireRole('customer'));

  router.get('/addresses', (req, res) => {
    // An empty city means no filter.
    const { city } = addressQuery.parse({ city: req.query.city || undefined });
    const items = city
      ? db.all(`SELECT ${ADDRESS_COLUMNS} FROM addresses WHERE user_id = ? AND city = ? ORDER BY id`, userId(req), city)
      : db.all(`SELECT ${ADDRESS_COLUMNS} FROM addresses WHERE user_id = ? ORDER BY id`, userId(req));
    res.json({ items });
  });

  router.post('/addresses', (req, res) => {
    const body = addressBody.parse(req.body);
    const { id } = db.run(
      'INSERT INTO addresses (user_id, label, line1, line2, city, state, pincode) VALUES (?, ?, ?, ?, ?, ?, ?)',
      userId(req), body.label, body.line1, body.line2, body.city, CITY_STATES[body.city], body.pincode,
    );
    res.status(201).json({ address: getAddress(req, id) });
  });

  router.put('/addresses/:id', (req, res) => {
    const { id } = getAddress(req, idParam(req, 'id', 'Address'));
    const body = addressBody.parse(req.body);
    db.run(
      'UPDATE addresses SET label = ?, line1 = ?, line2 = ?, city = ?, state = ?, pincode = ? WHERE id = ?',
      body.label, body.line1, body.line2, body.city, CITY_STATES[body.city], body.pincode, id,
    );
    res.json({ address: getAddress(req, id) });
  });

  router.delete('/addresses/:id', (req, res) => {
    db.run('DELETE FROM addresses WHERE id = ?', getAddress(req, idParam(req, 'id', 'Address')).id);
    res.status(204).end();
  });

  router.get('/favourites', (req, res) => {
    const rows = db.all<RestaurantRow>(
      `${RESTAURANT_SELECT} JOIN favourites f ON f.restaurant_id = r.id WHERE f.user_id = ? ORDER BY r.name`,
      userId(req),
    );
    res.json({ items: rows.map(restaurantDto) });
  });

  router.put('/favourites/:restaurantId', (req, res) => {
    const id = idParam(req, 'restaurantId', 'Restaurant');
    if (!getRestaurant(db, id)) throw notFound('Restaurant');
    db.run('INSERT OR IGNORE INTO favourites (user_id, restaurant_id) VALUES (?, ?)', userId(req), id);
    res.status(204).end();
  });

  router.delete('/favourites/:restaurantId', (req, res) => {
    db.run('DELETE FROM favourites WHERE user_id = ? AND restaurant_id = ?', userId(req), idParam(req, 'restaurantId', 'Restaurant'));
    res.status(204).end();
  });

  router.post('/orders', (req, res) => {
    const { id, created } = placeOrder(db, config, userId(req), orderBody.parse(req.body));
    res.status(created ? 201 : 200).json({ order: getOrder(db, config, { userId: userId(req) }, id) });
  });

  router.get('/orders', (req, res) => {
    res.json({ items: listOrders(db, config, { userId: userId(req) }) });
  });

  router.get('/orders/:id', (req, res) => {
    res.json({ order: getOrder(db, config, { userId: userId(req) }, idParam(req, 'id', 'Order')) });
  });

  router.post('/orders/:id/cancel', (req, res) => {
    res.json({ order: changeStatus(db, config, { userId: userId(req) }, idParam(req, 'id', 'Order'), 'cancelled') });
  });

  router.post('/orders/:id/review', (req, res) => {
    const id = idParam(req, 'id', 'Order');
    res.status(201).json({ order: reviewOrder(db, config, currentUser(req), id, reviewBody.parse(req.body)) });
  });

  return router;
}
