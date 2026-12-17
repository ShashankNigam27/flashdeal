import { pool } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";

export async function atomicBuy({ userId, saleId, idempotencyKey }) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Check AND decrease in ONE statement
    const updated = await client.query(
      `UPDATE sales
          SET stock_remaining = stock_remaining - 1
        WHERE id = $1
          AND stock_remaining > 0
          AND now() BETWEEN starts_at AND ends_at
        RETURNING stock_remaining`,
      [saleId],
    );
    //nothing changed? find out why? then reject

    if (updated.rowCount === 0) {
      await client.query("ROLLBACK");

      const { rows } = await client.query(
        `
            SELECT stock_remaining, starts_at, ends_at
            FROM sales
            WHERE id = $1
            `,
        [saleId],
      );

      const sale = rows[0];
      if (!sale) throw new ApiError(404, "SALE_NOT_FOUND", "Sale not found");

      const now = new Date();

      if (now < sale.starts_at || now > sale.ends_at) {
        throw new ApiError(409, "SALE_NOT_ACTIVE", "Sale is not active");
      }

      throw new ApiError(409, "SOLD_OUT", "Sold out");
    }
    const result = await client.query(
      `
        INSERT INTO orders (user_id, sale_id, strategy, idempotency_key)
        VALUES ($1, $2, 'atomic', $3)
        RETURNING id
        `,
      [userId, saleId, idempotencyKey],
    );

    await client.query("COMMIT");
    return { orderId: result.rows[0].id, status: "confirmed" };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
