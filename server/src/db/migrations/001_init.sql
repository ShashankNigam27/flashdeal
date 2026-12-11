CREATE EXTENSION IF NOT EXISTS vector;

-- users: everyone who can log in. role decides access:
-- customers can buy, admins create products and sales.

CREATE TABLE users(
 id BIGSERIAL PRIMARY KEY,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_paise INTEGER NOT NULL CHECK (price_paise>0),
    image_url TEXT,
    embedding vector(768),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sales(
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sale_price_paise INTEGER NOT NULL CHECK (sale_price_paise > 0),
    total_stock INTEGER NOT NULL CHECK (total_stock > 0),
    stock_remaining INTEGER NOT NULL CHECK (stock_remaining >= 0),
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (ends_at > starts_at),
    CHECK (stock_remaining <= total_stock)
);

CREATE TABLE orders(
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    sale_id BIGINT NOT NULL REFERENCES sales(id),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity = 1),
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'failed')),
    strategy TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- CREATE TABLE schema_migrations (
--     filename TEXT PRIMARY KEY,
--     applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
-- );