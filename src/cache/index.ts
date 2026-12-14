import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";

const PREFIX = "short:";

let client: Redis | null = null;
let ready = false;
let reportedDown = false;

export function initCache(): void {
  if (client) return;
  if (!env.CACHE_ENABLED || !env.REDIS_URL) {
    logger.info("Cache disabled, running without Redis");
    return;
  }

  client = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    retryStrategy: (times) => Math.min(times * 200, 5000),
  });

  client.on("ready", () => {
    ready = true;
    reportedDown = false;
    logger.info("Redis ready");
  });

  client.on("close", () => {
    ready = false;
  });

  client.on("error", (err) => {
    // emitted on every retry, so report each outage only once
    if (!reportedDown) logger.warn(`Redis unavailable: ${err.message}`);
    reportedDown = true;
  });

  // not awaited: the API must start even when Redis is down
  client.connect().catch(() => {});
}

export async function getCachedUrl(code: string): Promise<string | null> {
  if (!client || !ready) return null;
  try {
    return await client.get(PREFIX + code);
  } catch (err) {
    logger.error({ err }, "cache get failed");
    return null;
  }
}

export async function setCachedUrl(code: string, url: string, ttl: number): Promise<void> {
  if (!client || !ready) return;
  try {
    await client.set(PREFIX + code, url, "EX", ttl);
  } catch (err) {
    logger.error({ err }, "cache set failed");
  }
}

export async function deleteCachedUrl(code: string): Promise<void> {
  if (!client || !ready) return;
  try {
    await client.del(PREFIX + code);
  } catch (err) {
    logger.error({ err }, "cache del failed");
  }
}

export async function closeCache(): Promise<void> {
  if (!client) return;
  try {
    await client.quit();
  } catch {
    client.disconnect();
  }
  client = null;
  ready = false;
}
