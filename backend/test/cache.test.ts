import assert from 'node:assert/strict';
import net, { type AddressInfo } from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { startTestApp } from './helpers.js';

/** Replies to the commands the cache sends. Reads miss and writes are refused, as when Redis is out of memory. */
const REPLIES: Record<string, string> = { HELLO: '%0\r\n', GET: '_\r\n', SET: '-OOM command not allowed\r\n' };

test('filter options are still served when the cache refuses the write', async (t) => {
  const sockets: net.Socket[] = [];
  const redis = net.createServer((socket) => {
    sockets.push(socket);
    let received = '';
    socket.on('data', (chunk) => {
      received += chunk;
      for (let match; (match = /\*\d+\r\n\$\d+\r\n([A-Z]+)\r\n/.exec(received)); ) {
        received = received.slice(match.index + match[0].length);
        socket.write(REPLIES[match[1]!] ?? '+OK\r\n');
      }
    });
  });
  await new Promise<void>((resolve) => redis.listen(0, '127.0.0.1', resolve));

  // The cache connection stays open for the life of the process, so keep hold of it to let the process exit.
  const createConnection = net.createConnection;
  t.mock.method(net, 'createConnection', (...args: Parameters<typeof createConnection>) => {
    const socket = createConnection(...args);
    sockets.push(socket);
    return socket;
  });
  const logged = t.mock.method(console, 'error', () => {});
  const previousUrl = process.env.REDIS_URL;
  process.env.REDIS_URL = `redis://127.0.0.1:${(redis.address() as AddressInfo).port}`;
  const app = await startTestApp();
  t.after(async () => {
    if (previousUrl === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = previousUrl;
    await app.stop();
    redis.unref();
    for (const socket of sockets) socket.unref();
  });

  const refused = () => logged.mock.calls.some(({ arguments: args }) => /OOM/.test(String((args as unknown[])[0])));
  // The first requests skip the cache while it connects.
  for (let attempt = 0; attempt < 100 && !refused(); attempt++) {
    const meta = await app.client().get('/meta');
    assert.equal(meta.status, 200);
    assert.ok(meta.body.cuisines.length > 0);
    await sleep(20);
  }
  assert.ok(refused(), 'the failed write is caught and logged');
});
