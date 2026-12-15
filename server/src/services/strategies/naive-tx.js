import { pool } from '../../config/db.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

export async function naiveTxBuy({ userId, saleId }) {
  const client = await pool.connect();

  try {
    await client.query(`BEGIN ISOLATION LEVEL ${env.ISOLATION_LEVEL}`);

    // Same as naive: a plain read, NO "FOR UPDATE"
    const { rows } = await client.query(
      'SELECT stock_remaining, starts_at, ends_at FROM sales WHERE id = $1',
      [saleId]
    );
    const sale = rows[0];
    if (!sale) throw new ApiError(404, 'SALE_NOT_FOUND', 'Sale not found');

    const now = new Date();
    if (now < sale.starts_at || now > sale.ends_at) {
      throw new ApiError(409, 'SALE_NOT_ACTIVE', 'Sale is not active');
    }
    if (sale.stock_remaining <= 0) {
      throw new ApiError(409, 'SOLD_OUT', 'Sold out');
    }

    // Same bug as naive: the new value is computed in JavaScript
    const newStock = sale.stock_remaining - 1;
    await client.query('UPDATE sales SET stock_remaining = $1 WHERE id = $2', [newStock, saleId]);

    const result = await client.query(
      `INSERT INTO orders (user_id, sale_id, strategy)
       VALUES ($1, $2, 'naive-tx')
       RETURNING id`,
      [userId, saleId]
    );

    await client.query('COMMIT');
    return { orderId: result.rows[0].id, status: 'confirmed' };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}