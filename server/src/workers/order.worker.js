import { Worker } from "bullmq";
import IORedis from "ioredis";
import { env } from "../config/env.js";
import { pool } from "../config/db.js";
import { logger } from "../config/logger.js";
import { release } from "../services/stock.service.js";

const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

async function createOrder({ userId, saleId }) {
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
      `INSERT INTO orders (user_id, sale_id, strategy) VALUES ($1, $2, 'redis')`, [userId, saleId],     
    );
    await client.query("COMMIT");                             
  } catch (err) {
    await client.query("ROLLBACK");                              
    throw err;                                                 
  } finally {
    client.release();                                          
  }
}

const worker = new Worker("orders", async (job) => createOrder(job.data), {   
  connection,
  concurrency: 5,         
});

worker.on("completed", (job) => logger.info({ jobId: job.id }, "order created"));

worker.on("failed", async (job, err) => {
  logger.error({ jobId: job?.id, err }, "order job failed");
  // last attempt? -> compensation
  if (job && job.attemptsMade >= job.opts.attempts) {          
    await release(job.data.saleId);
    logger.warn({ saleId: job.data.saleId }, "unit released back to redis");
  }
});

logger.info("orders worker started");