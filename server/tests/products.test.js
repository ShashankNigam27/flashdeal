import {describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import {app} from '../src/app.js';
import { resetDb, createUserAndLogin, closeConnections } from './helpers.js';

describe('products API', () => {
    beforeEach(async () => {
        await resetDb();
    });

    afterAll(async () => {
        await closeConnections();
    });

    it('lists products (empty at first)', async() => {
        const res = await request(app).get('/api/v1/products');
        expect(res.status).toBe(200);
        expect(res.body.items).toEqual([]);
    });

    it('rejects product creation by a customer with 403', async() => {
        const token = await createUserAndLogin('cust@test.com');
        const res = await request(app)
            .post('/api/v1/products')
            .set('Authorization', `Bearer ${token}`)
            .send({name: 'Phone', pricePaise:100000});
        expect(res.status).toBe(403);
    });

    it('lets an admin create a product', async() => {
        const token = await createUserAndLogin('admin@test.com','admin');
        const res = await request(app)
            .post('/api/v1/products')
            .set('Authorization', `Bearer ${token}`)
            .send({name: 'Phone', pricePaise:100000});
        expect(res.status).toBe(201);
        expect(res.body.product.name).toBe('Phone'); 
    });
});