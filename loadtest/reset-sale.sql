DELETE FROM orders WHERE sale_id = 1;
UPDATE sales
    SET stock_remaining = total_stock,
        starts_at = now() - interval '1 hour',
        ends_at = now() + interval '1 day'
    WHERE id = 1;