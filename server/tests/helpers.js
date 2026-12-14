import request from 'supertest';
import {pool} from '../src/config/db.js';
import {redis} from '../src/config/redis.js';
import {app} from '../src/app.js';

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