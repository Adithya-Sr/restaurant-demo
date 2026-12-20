import type { AddressInfo } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import type { Config } from '../src/config.js';
import { Db } from '../src/db.js';
import { DEMO_PASSWORD, seed } from '../src/seed/seed.js';

export const PICKUP = 30_000;
export const DELIVERY = 60_000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;

export class Client {
  private cookie = '';

  constructor(private readonly base: string) {}

  async call(method: string, url: string, body?: unknown): Promise<{ status: number; body: Json; headers: Headers }> {
    const response = await fetch(`${this.base}/api${url}`, {
      method,
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0]!;
    const text = await response.text();
    const isHtml = response.headers.get('content-type')?.startsWith('text/html');
    return { status: response.status, body: isHtml ? text : text ? JSON.parse(text) : undefined, headers: response.headers };
  }

  get = (url: string) => this.call('GET', url);
  post = (url: string, body?: unknown) => this.call('POST', url, body);
  put = (url: string, body?: unknown) => this.call('PUT', url, body);
  patch = (url: string, body?: unknown) => this.call('PATCH', url, body);
  delete = (url: string) => this.call('DELETE', url);
}

/** Starts the real app on a free port with a seeded temporary database and a controllable clock. */
export async function startTestApp() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'food-delivery-'));
  let now = Date.now();
  const config: Config = {
    dbPath: path.join(dir, 'test.db'),
    host: '127.0.0.1',
    port: 0,
    cookieSecure: false,
    pickupDelayMs: PICKUP,
    deliveryDelayMs: DELIVERY,
    now: () => now,
  };
  const db = new Db(config.dbPath);
  await seed(db, now);
  const server = createApp(db, config).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  let customers = 0;

  return {
    db,
    config,
    client: () => new Client(base),
    advance: (ms: number) => {
      now += ms;
    },
    async login(email: string): Promise<Client> {
      const client = new Client(base);
      const { status } = await client.post('/auth/login', { email, password: DEMO_PASSWORD });
      if (status !== 200) throw new Error(`Login failed for ${email}: ${status}`);
      return client;
    },
    /** A new customer with one address in the given city. */
    async customer(city = 'Bengaluru'): Promise<{ client: Client; addressId: number }> {
      const client = new Client(base);
      const registered = await client.post('/auth/register', { name: 'Test User', email: `test${++customers}@example.com`, phone: '9876500000', password: 'password123' });
      if (registered.status !== 201) throw new Error(`Register failed: ${registered.status}`);
      const address = await client.post('/addresses', { label: 'Home', line1: '1 Test Street', city, pincode: '560001' });
      return { client, addressId: address.body.address.id };
    },
    async stop() {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;

/** Quotes and places an order for the first two menu items. Restaurant 1 is in Bengaluru and belongs to owner1. */
export async function placeOrder(client: Client, addressId: number, overrides: Record<string, unknown> = {}) {
  const { body } = await client.get('/restaurants/1');
  const cart = { restaurantId: 1, items: [{ menuItemId: body.menu[0].id, quantity: 2 }, { menuItemId: body.menu[1].id, quantity: 1 }] };
  const quote = await client.post('/orders/quote', cart);
  return client.post('/orders', {
    ...cart,
    addressId,
    paymentMethod: 'cod',
    idempotencyKey: crypto.randomUUID(),
    expectedTotal: quote.body.quote.total,
    ...overrides,
  });
}
