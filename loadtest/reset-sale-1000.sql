-- Experiment only: high-stock test (1,000 units) used to compare v2 vs v3 lock time.
-- After running, restore normal stock with:
--   UPDATE sales SET total_stock = 50, stock_remaining = 50 WHERE id = 1;
DELETE FROM orders WHERE sale_id = 1;
UPDATE sales
   SET total_stock = 1000,
       stock_remaining = 1000,
       starts_at = now() - interval '1 hour',
       ends_at   = now() + interval '1 day'
 WHERE id = 1;