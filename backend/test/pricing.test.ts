import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { buildQuote } from '../src/services/pricing.js';
import { getMenu } from '../src/services/restaurants.js';
import { startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

const randomQuantity = () => 1 + Math.floor(Math.random() * 6);

test('a percentage coupon takes the exact share off any cart', () => {
  const [masalaDosa, gheeRoast] = getMenu(app.db, 1);
  const items = [
    { menuItemId: masalaDosa!.id, quantity: randomQuantity() },
    { menuItemId: gheeRoast!.id, quantity: randomQuantity() },
  ];
  const quote = buildQuote(app.db, { restaurantId: 1, items, coupon: 'SAVE10' });
  assert.equal(quote.coupon, 'SAVE10');
  assert.equal(quote.discount, Math.round((quote.subtotal * 10) / 100), `subtotal ${quote.subtotal}`);
});
