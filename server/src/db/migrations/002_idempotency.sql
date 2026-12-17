ALTER TABLE orders ADD COLUMN idempotency_key TEXT;

ALTER TABLE orders 
    ADD CONSTRAINT orders_user_idem_unique UNIQUE (user_id, idempotency_key);