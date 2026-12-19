import { createClient } from 'redis';

type CacheClient = ReturnType<typeof createClient>;

let client: CacheClient | undefined;

/** The shared connection, or undefined when REDIS_URL is not set or Redis is not reachable yet. */
function connection(): CacheClient | undefined {
  const url = process.env.REDIS_URL;
  if (!url) return undefined;
  if (!client) {
    client = createClient({ url });
    client.on('error', (error: Error) => console.error(`Cache error: ${error.message}`));
    client.connect().catch((error: Error) => console.error(`Cache unavailable: ${error.message}`));
  }
  return client.isReady ? client : undefined;
}

export async function readCache<T>(key: string): Promise<T | undefined> {
  try {
    const value = await connection()?.get(key);
    return value ? (JSON.parse(value) as T) : undefined;
  } catch (error) {
    console.error(error);
    return undefined;
  }
}

export async function writeCache(key: string, value: unknown, seconds: number): Promise<void> {
  await connection()?.set(key, JSON.stringify(value), { EX: seconds });
}
