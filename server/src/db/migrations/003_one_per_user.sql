ALTER TABLE orders
    ADD CONSTRAINT orders_one_per_user UNIQUE (user_id, sale_id);