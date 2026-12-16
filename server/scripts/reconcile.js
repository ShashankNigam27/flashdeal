import { pool } from "../src/config/db.js";
import { redis } from "../src/config/redis.js";
import { stockKey } from "../src/services/stock.service.js";

const saleId = Number(process.argv[2] ?? 1);          // run as: node scripts/reconcile.js 1

const { rows: [sale] } = await pool.query(
  "SELECT total_stock, stock_remaining FROM sales WHERE id = $1", [saleId]);         
const { rows: [{ sold }] } = await pool.query(
  "SELECT COUNT(*)::int AS sold FROM orders WHERE sale_id = $1", [saleId]);  
const redisStock = Number(await redis.get(stockKey(saleId)));              

const checks = {
  redisMatchesOrders: sale.total_stock - redisStock === sold,
  pgMatchesRedis: sale.stock_remaining === redisStock,                              // hint: compare with what?
  noOversell: sold <= sale.total_stock,                                              // hint: the maximum allowed
};

console.table({ total: sale.total_stock, pgRemaining: sale.stock_remaining, redisStock, sold });
console.log(checks);
console.log(Object.values(checks).every(Boolean) ? "✅ RECONCILED" : "❌ MISMATCH");

await pool.end();
await redis.quit();