## k6 load test: 1,000 buy attempts, 200 concurrent VUs, stock 50
Median of 3 runs · Machine: Intel i5-10500H, 16 GB RAM, Windows 11 · Docker Postgres + Redis · PG_POOL_MAX=10

| Version | Oversold units | Req/s | p50 | p95 | Errors |
|---|---|---|---|---|---|
| v1 naive | 950 | 183.6 | 1.09 s | 1.27 s | 0% |
| v2 rowlock | 0 | 662.1 | 244ms | 516ms | 0% |
| v3 atomic | 0 | 606.6 | 276ms | 483ms | 0% |
| v4 redis + queue| 0 | 1350.4 | 124ms | 273ms | 0% |

### Notes

**v1 naive: every buyer "succeeded"**
- All 3 runs created exactly 1,000 orders for 50 units; no request ever received
  `409 SOLD_OUT`.
- Cause: a lost-update race. The naive strategy reads `stock_remaining`, computes
  `stock - 1` in JavaScript, then writes it back in a separate query. Concurrent
  requests read the same value (50) before any write lands, so each one writes 49
  and creates an order.
- `CHECK (stock_remaining >= 0)` never fired: every write stored a valid (but stale)
  value. Constraints alone cannot prevent this race.
- Confirmed independently by an automated test (`tests/concurrency.test.js`):
  200 parallel buyers, 50 stock → 200 orders.

**Load model: changed from 1,000 to 200 concurrent virtual users**
- The first attempt used 1,000 VUs firing at the same instant. 71% of requests
  failed with `connection refused` before reaching the app: the OS accept queue
  (listen backlog) on Windows overflowed. Raising Node's backlog to 2048 did not
  help on this machine.
- This was a limit of the test machine, not the application. The model was changed
  to `shared-iterations`: 200 concurrent VUs processing 1,000 buy attempts, each with
  a distinct customer token. Result: 0% failed requests and comparable runs.
  All later versions use this same model.

**Latency of about 1 s is mostly pool queueing**
- 200 concurrent requests share a pool of 10 Postgres connections, so most requests
  wait for a free connection. The effect of pool size is measured separately in Phase 6.

**Protocol**
- Before every run: `loadtest/reset-sale.sql` deletes the sale's orders, restores
  stock to 50 and keeps the sale window active.
- Server started with `node src/server.js` (no watch mode). One run per command;
  the median of 3 runs is reported. Run-to-run variance was 162–202 req/s.
- Raw k6 summaries: `loadtest/results/v1-naive-{1,2,3}.json`.
- Tooling note: k6's automatic extension resolution failed on this install;
  runs use `K6_AUTO_EXTENSION_RESOLUTION=false`.

**v2 rowlock: oversell fixed**
- `SELECT ... FOR UPDATE` inside a transaction serialises buyers on the sale row.
  All 3 runs created exactly 50 orders; 950 requests correctly received `409 SOLD_OUT`.
- Faster than v1, not slower: v1 wrote 1,000 orders because it never detected
  that stock ran out, while v2 wrote 50 and rejected the rest after a cheap locked
  read. The lock's cost shows in the waiting time of the 50 successful buyers.
- k6 now treats 201 and 409 as expected responses (`http.expectedStatuses`),
  so "Errors" only counts real failures. This does not change the v1 numbers
  (v1 never returned 409).

**v3 atomic vs v2 rowlock: no meaningful difference at this load**
- v3 checks and decrements stock in one conditional UPDATE
  (`WHERE stock_remaining > 0`), so the lock is held for less time.
- Medians were within run-to-run noise (v2 alone varied 602–696 req/s).
- Reason: with stock 50, only 50 requests write; 950 are cheap rejections, and both
  versions are bottlenecked by queueing for the 10-connection pool.
- v3's advantage should appear when many buyers succeed (high stock), where time
  spent holding the lock dominates.

### Experiment: high stock (1,000), so every request takes the lock and writes
Median of 3 runs, same load model (200 VUs, 1,000 attempts)

| Version | Req/s | p50 | p95 |
|---|---|---|---|
| v2 rowlock | 181.0 | 1.06 s | 1.14 s |
| v3 atomic | 202.3 | 946 ms | 1.05 s |

- High-stock experiment uses `loadtest/reset-sale-1000.sql` instead of
  `reset-sale.sql`.
- v3: +12% throughput, −11% p50, −8% p95. The run ranges do not overlap
  (v3 198–206 req/s vs v2 180–191 req/s).
- Reason: v3 holds the row lock across 2 round trips (conditional UPDATE, INSERT)
  instead of 3 (SELECT FOR UPDATE, UPDATE, INSERT).
- At stock 50 the two were indistinguishable, so the benefit depends on how many
  requests actually contend for the lock.


### Experiment: connection pool size (v3 atomic, stock 50)

| PG_POOL_MAX | Runs | Req/s | p50 | p95 |
|---|---|---|---|---|
| 5 | 1 | 544.9 | 310 ms | 576 ms |
| 10 | 3 (median) | 638.5 | 259 ms | 457 ms |
| 20 | 3 (median) | 603.8 | 296 ms | 486 ms |
| 50 | 1 | 627.9 | 259 ms | 641 ms |

- No throughput gain beyond ~10 connections: pool 10 vs 20 medians differ by
  ~5%, smaller than run-to-run spread (pool 20 ranged 528–662 req/s).
- 50 connections showed the highest p95: more concurrent transactions contend
  for the same sale row inside Postgres instead of queueing in Node.
- Single runs misled twice (a low pool-10 run, a high pool-20 run), so
  conclusions use medians of 3.
- Main benchmarks keep PG_POOL_MAX=10.

### v4: Redis reservation + BullMQ worker

- Stock lives in Redis; a Lua script checks and decrements atomically (one step).
- Buyers get 202 RESERVED immediately; a worker writes orders to Postgres in the background.
- Failed jobs retry 5x with exponential backoff; on final failure the unit is released
  back to Redis (compensation). Verified live: a buggy worker returned the unit correctly.
- Reconciliation after each run (total - redis stock = orders, pg stock = redis stock,
  no oversell): passed 3/3.
- Median of 3: 1350 req/s, ~2.2x v3. Runs rose 1097 -> 1350 -> 1714 (warm-up effect:
  JIT + connections); future runs should do one discarded warm-up run first.
- The bottleneck has moved from the DB row lock to the single Node process: p50 ≈ 200
  in-flight / throughput (Little's Law). The next step would be scaling out Node processes.