import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { Worker } from "bullmq";
import IORedis from "ioredis";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { pool } from "../src/config/db.js";
import { ordersQueue, queueConnection } from "../src/queues/orders.queue.js";
import { createOrder } from "../src/workers/createOrder.js";
import { primeStock } from "../src/services/stock.service.js";
import { resetDb, createCustomers, createActiveSale, closeConnections } from "./helpers.js";
import { redis } from "../src/config/redis.js";

async function waitForQueueDrain(timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const c = await ordersQueue.getJobCounts("waiting", "active", "delayed");
    if (c.waiting + c.active + c.delayed === 0) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("queue did not drain in time");
}

describe("buy under concurrency", () => {
  let worker, workerConn;

  beforeAll(() => {
    workerConn = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
    worker = new Worker("orders", (job) => createOrder(job.data), {
      connection: workerConn,
      concurrency: 5,
    });
  });
  
  beforeEach(async () => {
    await resetDb();
    await redis.flushdb();
    await ordersQueue.obliterate({ force: true });
  });

  afterAll(async () => {
    await worker.close();
    await ordersQueue.close();
    await queueConnection.quit();
    await workerConn.quit();
    await closeConnections();
  });

  it("never sells more than the stock", async () => {
    console.log("strategy:", env.BUY_STRATEGY, "| isolation:", env.ISOLATION_LEVEL);
    const STOCK = 50;
    const BUYERS = 200;

    const tokens = await createCustomers(BUYERS);
    const saleId = await createActiveSale(STOCK);
    if (env.BUY_STRATEGY === "redis") await primeStock(saleId);

    const responses = await Promise.all(
      tokens.map((token) =>
        request(app).post(`/api/v1/sales/${saleId}/buy`).set("Authorization", `Bearer ${token}`),
      ),
    );

    if (env.BUY_STRATEGY === "redis") await waitForQueueDrain();

    const statusCounts = {};
    for (const r of responses) statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    console.log("status codes:", statusCounts);

    const bought = responses.filter((r) => r.status === 201 || r.status === 202).length;
    expect(bought).toBe(STOCK);

    const { rows } = await pool.query(
      "SELECT count(*)::int AS orders FROM orders WHERE sale_id = $1",
      [saleId],
    );
    console.log(`orders created: ${rows[0].orders} (stock was ${STOCK})`);
    expect(rows[0].orders).toBe(STOCK);
  }, 30000);

  it("same idempotency key fired 10x in parallel creates exactly one order", async () => {
  const [token] = await createCustomers(1);
  const saleId = await createActiveSale(50);
  if (env.BUY_STRATEGY === "redis") await primeStock(saleId);

  const responses = await Promise.all(
    Array.from({ length: 10 }, () =>                     
      request(app)
        .post(`/api/v1/sales/${saleId}/buy`)
        .set("Authorization", `Bearer ${token}`)
        .set("Idempotency-Key", "same-key"),                      
    ),
  );

  if (env.BUY_STRATEGY === "redis") await waitForQueueDrain();

  const codes = responses.map((r) => r.status);
  console.log("idempotency codes:", codes);

  // every response is either a success (real or replayed) or "in progress"
  for (const c of codes) expect([201, 202, 409, 429]).toContain(c);

  const { rows } = await pool.query(
    "SELECT count(*)::int AS orders FROM orders WHERE sale_id = $1",
    [saleId],
  );
  expect(rows[0].orders).toBe(1);                       
}, 30000);
  it("one customer can buy only one unit", async() => {
    const [token] = await createCustomers(1);
    const saleId = await createActiveSale(50);
    if(env.BUY_STRATEGY === "redis") await primeStock(saleId);

    const responses = await Promise.all(
      Array.from({length: 5}, (_, i) => 
        request(app)
          .post(`/api/v1/sales/${saleId}/buy`)
          .set("Authorization", `Bearer ${token}`)
          .set("Idempotency-Key", `key-${i}`),
      ),
    );
    if (env.BUY_STRATEGY === "redis") await waitForQueueDrain();

  const codes = responses.map((r) => r.status);
  console.log("one-per-user codes:", codes, responses.map((r) => r.body?.error?.code));

  const { rows } = await pool.query(
    "SELECT count(*)::int AS orders FROM orders WHERE sale_id = $1", [saleId]);
  expect(rows[0].orders).toBe(1);                   // max per customer
}, 30000);
  it("rate limits a user after 5 attempts in the window", async()=> {
    const [token] = await createCustomers(1);
    const saleId = await createActiveSale(50);
    if(env.BUY_STRATEGY==="redis") await primeStock(saleId);

    const responses = await Promise.all(
      Array.from({length: 8}, (_, i) => 
        request(app)
        .post(`/api/v1/sales/${saleId}/buy`)
        .set("Authorization", `Bearer ${token}`)
        .set("Idempotency-Key", `rl-${i}`),
      ),
    );
    if(env.BUY_STRATEGY==="redis") await waitForQueueDrain();

    const codes = responses.map((r) => r.status);

    console.log("rate-limit codes: ", codes);
    const limited = codes.filter((c) => c === 429).length;
  expect(limited).toBe(3);                                    
  expect(responses.find((r) => r.status === 429).headers["retry-after"]).toBeDefined();
}, 30000);
  
});