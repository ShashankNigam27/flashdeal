# FlashDeal

FlashDeal: a flash-sale backend that stays correct under concurrency. When
thousands of buyers try to buy a limited stock at the same moment, FlashDeal
guarantees no item is ever oversold. It compares four approaches (naive,
database row locks, atomic SQL updates, and Redis with a job queue) and
benchmarks each for correctness and speed. Built with Node.js, Express,
PostgreSQL, Redis and BullMQ.