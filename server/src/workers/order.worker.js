import { Worker } from "bullmq";
import IORedis from "ioredis";
import { env } from "../config/env.js";
import { createOrder } from "./createOrder.js";
import { logger } from "../config/logger.js";
import { release } from "../services/stock.service.js";

const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

const worker = new Worker("orders", async (job) => createOrder(job.data), {   
  connection,
  concurrency: 5,         
});

worker.on("completed", (job) => logger.info({ jobId: job.id }, "order created"));

worker.on("failed", async (job, err) => {
  
  logger.error({ jobId: job?.id, err }, "order job failed");
  // last attempt? -> compensation
  if (job && job.attemptsMade >= job.opts.attempts) {          
    await release(job.data.saleId, job.data.userId);
    logger.warn({ saleId: job.data.saleId }, "unit released back to redis");
  }
});

logger.info("orders worker started");