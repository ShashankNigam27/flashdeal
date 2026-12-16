import { redis } from "../config/redis.js";
import { pool } from "../config/db.js";

//Key naming: one redis key per sale, keep it in one place so every file uses the same name

export const stockKey = (saleId) => `stock:sale:${saleId}`;

export async function primeStock(saleId) {
  //Read stock_remaining for this sale from postgres

  const { rows } = await pool.query("SELECT stock_remaining from sales WHERE id = $1", [
    saleId,
  ]);

  if (!rows[0]) throw new Error(`sale ${saleId} not found`);

  //2 Write it into redis (plain set overwrites any old value, which is what a reset wants)
  await redis.set(stockKey(saleId), rows[0].stock_remaining);
  return rows[0].stock_remaining;
}

const RESERVE_LUA = `
    local stock = redis.call('GET', KEYS[1])
    if not stock then return -2 end
    if tonumber(stock) <= 0 then return -1 end
    return redis.call('DECR', KEYS[1])
`;

export async function reserve(saleId){
    //eval(script, numberOfKeys, key1, ...)
    return redis.eval(RESERVE_LUA, 1, stockKey(saleId));
}

export async function release(saleId){
    //compensation: give the unit back
    return redis.incr(stockKey(saleId));
}
