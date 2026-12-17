import { redis } from "../config/redis.js";
import { pool } from "../config/db.js";

//Key naming: one redis key per sale, keep it in one place so every file uses the same name

export const stockKey = (saleId) => `stock:sale:${saleId}`;
export const buyersKey = (saleId) => `sale:${saleId}:buyers`;

export async function primeStock(saleId) {
  //Read stock_remaining for this sale from postgres

  const { rows } = await pool.query("SELECT stock_remaining from sales WHERE id = $1", [
    saleId,
  ]);

  if (!rows[0]) throw new Error(`sale ${saleId} not found`);

  //2 Write it into redis (plain set overwrites any old value, which is what a reset wants)
  await redis.set(stockKey(saleId), rows[0].stock_remaining);
  await redis.del(buyersKey(saleId));
  return rows[0].stock_remaining;
}

const RESERVE_LUA = `
  if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then return -3 end
  local stock = redis.call('GET', KEYS[1])
  if not stock then return -2 end
  if tonumber(stock) <= 0 then return -1 end
  redis.call('SADD', KEYS[2], ARGV[1])
  return redis.call('DECR', KEYS[1])
`;

export async function reserve(saleId, userId){
    //eval(script, numberOfKeys, key1, ...)
    return redis.eval(RESERVE_LUA, 2, stockKey(saleId), buyersKey(saleId), userId);
}

export async function release(saleId, userId){
    //compensation: give the unit back
    await redis.incr(stockKey(saleId));
    await redis.srem(buyersKey(saleId), userId);
    
}
