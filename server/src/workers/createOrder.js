import { pool } from "../config/db.js";

export async function createOrder({ userId, saleId, idempotencyKey }) {
  const client = await pool.connect();                          
  try {
    await client.query("BEGIN");

    const updated = await client.query(
      `UPDATE sales SET stock_remaining = stock_remaining - 1
       WHERE id = $1 AND stock_remaining > 0
       RETURNING stock_remaining`,                                         
      [saleId]
    );
    if (updated.rowCount === 0) throw new Error(`DB has no stock for sale ${saleId}`);  

    await client.query(
      `INSERT INTO orders (user_id, sale_id, strategy, idempotency_key) VALUES ($1, $2, 'redis', $3)`, [userId, saleId, idempotencyKey ?? null],     
    );
    await client.query("COMMIT");                             
  } catch (err) {
    await client.query("ROLLBACK");                              
    throw err;                                                 
  } finally {
    client.release();                                          
  }
}