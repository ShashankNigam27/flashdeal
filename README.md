# FlashDeal ⚡

**A high-concurrency flash-sale backend that never oversells, measured at every step.**

When 1,000 buyers hit "Buy" on 50 units at the same instant, a naive backend sells 1,000. FlashDeal sells exactly 50, and this repo shows the journey from the broken version to a Redis + queue design that handles **~2.2× the throughput** of the best Postgres-only version, with every claim backed by load tests.

**Stack:** Node.js · Express 5 · PostgreSQL 16 · Redis 7 (Lua) · BullMQ · Docker · k6 · Vitest · zod · pino

---

## Results

All runs: 1,000 buy attempts from 200 concurrent virtual users on a sale with 50 units of stock (k6, median of 3 runs, `PG_POOL_MAX=10`, i5-10500H / 16 GB / Windows 11 + Docker).

| Version | Strategy | Oversold | Req/s | p50 | p95 |
|---|---|---|---|---|---|
| v1 | Naive read → compute in JS → write | **950** (1,000 orders for 50 units) | 183.6 | 1.09 s | 1.27 s |
| v2 | Transaction + `SELECT … FOR UPDATE` | 0 | 662.1 | 244 ms | 516 ms |
| v3 | Atomic conditional `UPDATE … WHERE stock > 0` | 0 | 606.6 | 276 ms | 483 ms |
| **v4** | **Redis Lua reservation + BullMQ worker** | **0** | **1,350.4** | **124 ms** | **273 ms** |

After every v4 run, a reconciliation script checks that `total stock − Redis stock = orders in Postgres`, that Postgres and Redis agree, and that nothing was oversold. **It passed 3/3.**

More experiments (isolation levels, pool size, high-stock contention) are in [`docs/benchmarks.md`](docs/benchmarks.md).

### What the experiments showed

- **The bug is real.** v1 is a classic *lost update*: concurrent requests read the same stock value and each write `stock - 1`. Postgres's `CHECK (stock >= 0)` never fires, because the value never goes negative; it's just overwritten.
- **Stronger isolation alone doesn't fix it.** `REPEATABLE READ` / `SERIALIZABLE` stop the overselling but abort most transactions (179 of 200 failed), leaving 29 units **unsold** unless you add retries. Fixing the query beats raising the isolation level.
- **More DB connections ≠ more speed.** Pool sizes 10 and 20 performed the same (within noise); 50 made p95 worse. Every buyer contends for the **same row**, so the bottleneck is the hot row, not the pool.
- **Removing the hot row from the request path** (v4) is what moved throughput: ~2.2× v3, p50 down 55%.
- **The next bottleneck is a single Node process.** v4's p50 ≈ 200 in-flight requests ÷ throughput (Little's Law): requests are mostly *queueing*, not working. Next step: scale out Node processes.

---

## Architecture (v4)

```mermaid
flowchart LR
    C[Buyer] -->|POST /sales/:id/buy| API[Express API]
    API -->|rate limit + idempotency| R[(Redis)]
    API -->|Lua: check buyer + stock, DECR, SADD<br/>one atomic step| R
    API -->|enqueue job| Q[[BullMQ queue]]
    API -->|202 RESERVED / 409 SOLD_OUT| C
    Q --> W[Order worker]
    W -->|transaction: UPDATE stock + INSERT order| PG[(PostgreSQL)]
    W -.->|final failure: INCR stock, SREM buyer<br/>compensation| R
```

1. The buyer gets an answer from **Redis in ~1 ms**, with no database lock on the request path.
2. A Lua script makes "already bought? any stock left? take one and record the buyer" **one indivisible operation**, so two buyers can never both take the last unit.
3. Orders are written to Postgres **asynchronously** by a worker. Failed jobs retry 5× with exponential backoff; after the final failure, the unit is **released back to Redis** (compensation).

## Protections on the buy endpoint

| Problem | Defence | Layers |
|---|---|---|
| Overselling | Lua atomic reservation / atomic `UPDATE` | Redis + Postgres |
| Double-clicks & network retries | `Idempotency-Key` header: `SET NX` claim, response replay | Redis + `UNIQUE (user_id, idempotency_key)` |
| One bot buying everything | Max one unit per customer | Redis buyers set + `UNIQUE (user_id, sale_id)` |
| Request floods | Fixed-window rate limiter (5 attempts / 10 s / user) → `429` + `Retry-After` | Redis |
| Repeated identical reads | Cache-aside, 30 s TTL, invalidated on writes | Redis |

Every rule is enforced in Redis for speed **and** in Postgres as the permanent backstop: two layers that give the client the same answer.

---

## Tests

Vitest + supertest against real Postgres and Redis (separate test database and Redis DB), with an in-process BullMQ worker:

- **200 concurrent buyers, 50 units** → exactly 50 orders (for every strategy).
- **10 parallel requests with the same idempotency key** → exactly 1 order.
- **One customer, 5 attempts with different keys** → 1 success, 4 × `409 ALREADY_PURCHASED` (checked for both the Redis and Postgres paths).
- **8 rapid attempts** → 3 × `429` with a `Retry-After` header.

```bash
npm test
```

---

## Run it locally

**Requirements:** Node.js 20+, Docker, [k6](https://k6.io) (for load tests).

```bash
# 1. Start Postgres + Redis
docker compose up -d

# 2. Install and configure
cd server
npm install
cp .env.example .env            # set DATABASE_URL, REDIS_URL, JWT_SECRET, BUY_STRATEGY

# 3. Create tables and seed data (1 admin, 1,000 customers, 20 products, 1 sale)
npm run migrate
npm run seed

# 4. Run the API and the order worker (two terminals)
npm run dev
npm run worker
```

Choose the buy strategy with `BUY_STRATEGY` in `.env`: `naive`, `naive-tx`, `rowlock`, `atomic`, or `redis`.

### Load test

```bash
# reset the sale and prime Redis stock
Get-Content loadtest/reset-sale.sql | docker compose exec -T postgres psql -U flashdeal -d flashdeal
docker compose exec redis redis-cli SET stock:sale:1 50

cd loadtest
k6 run buy-rush.js
cd ../server && npm run reconcile 1
```

## API

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/auth/register` | — | Create an account |
| POST | `/api/v1/auth/login` | — | Get a JWT |
| GET | `/api/v1/me` | user | Current user |
| GET | `/api/v1/products` | — | List products (paginated) |
| GET | `/api/v1/products/:id` | — | Product detail (cached) |
| POST | `/api/v1/products` | admin | Create a product |
| GET | `/api/v1/sales/active` | — | Active sales (cached) |
| POST | `/api/v1/sales` | admin | Create a sale |
| POST | `/api/v1/sales/:id/buy` | user | Buy one unit (`Idempotency-Key` header supported) |
| GET | `/api/v1/orders/me` | user | My orders |

## Project structure

```
server/
  src/
    config/        env (zod-validated), db pool, redis, logger
    routes/        URL → middleware → controller
    middlewares/   auth, validation, idempotency, rate limit, errors
    controllers/   HTTP in/out only
    services/      business rules; strategies/ holds the 5 buy versions
    queues/        BullMQ queue
    workers/       order worker (createOrder + compensation)
    db/            migrations + queries
  scripts/         migrate, seed, reconcile
  tests/
loadtest/          k6 scripts + reset SQL
docs/              benchmarks.md, notes.md
```

## Roadmap

- [x] v1–v4 buy strategies with benchmarks
- [x] Idempotency, one-per-customer, rate limiting, caching
- [ ] Indexes + query-plan analysis (`EXPLAIN ANALYZE`), cursor pagination
- [ ] React frontend: live stock via SSE, reserved → confirmed flow, demo mode
- [ ] Deployment