import { redis } from "../config/redis.js";
import { env } from "../config/env.js";
import { config } from "dotenv";

// Cache-aside: return the cached value, or load it, store it, and return it
export async function cached(key, ttlSec, loader) {
  if (env.CACHE_ENABLED === "false") return loader();      // switch for benchmarking with/without

  const hit = await redis.get(key);                     
  if (hit) return JSON.parse(hit);

  const value = await loader();                            
  if (value !== undefined && value !== null) {
    await redis.set(key, JSON.stringify(value), "EX", ttlSec); 
  }
  return value;
}

export async function invalidate(...keys) {
  if (keys.length) await redis.del(...keys);             
}

export const cacheKeys = {
  activeSales: "cache:sales:active",
  product: (id) => `cache:product:${id}`,
};