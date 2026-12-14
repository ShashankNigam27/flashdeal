import request from 'supertest';
import {pool} from '../src/config/db.js';
import {redis} from '../src/config/redis.js';
import {app} from '../src/app.js';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env.js';

//empty every table and reset ids to 1 te same line as in seed.js

export async function resetDb(){
    await pool.query(`
        TRUNCATE orders, sales, products, users RESTART IDENTITY CASCADE
        `);
}

//REGISTER a user through the api and return their token

export async function createUserAndLogin(email, role='customer'){
    const password = 'password123';
    await request(app).post('/api/v1/auth/register').send({email, password});

    if(role==='admin'){
        await pool.query(`
            UPDATE users SET role = $1 WHERE email = $2`, ['admin', email]);
    }

    const res = await request(app).post('/api/v1/auth/login').send({email, password});
    return res.body.token;
}

//Close connections so vitest can exit cleanly
export async function closeConnections(){
    await pool.end();
    await redis.quit();
}

//Create N customers directly in the database and return a token for each (fast: so no bcrypt)
export async function createCustomers(n){
    const values = [];
    const placeholders = [];
    for(let i = 1; i <=n; i++){
        values.push(`buyers${i}@test.com`, 'not-a-real-hash');
        placeholders.push(`($${values.length - 1}, $${values.length})`);
    }
    const {rows} = await pool.query(`
        INSERT INTO users(email, password_hash) VALUES ${placeholders.join(', ')} RETURNING id
        `, values);
        return rows.map((r) => jwt.sign({sub: r.id, role: 'customer'}, env.JWT_SECRET, {expiresIn : '1h'}));
}

//Create one product and an active sale with the given stock; return the sale id
export async function createActiveSale(stock){
    const p = await pool.query(`
        INSERT INTO products (name, price_paise) VALUES ('Test Phone', 100000) RETURNING id`);
    const s = await pool.query(`
        INSERT INTO sales (product_id, sale_price_paise, total_stock, stock_remaining, starts_at, ends_at) VALUES ($1,80000,$2, $2, now()- interval '1 hour', now()+interval '1 hour') RETURNING id`,
    [p.rows[0].id, stock]);
    return s.rows[0].id;
}