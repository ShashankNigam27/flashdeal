import {describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import {app} from '../src/app.js';
import { resetDb, createUserAndLogin, closeConnections } from './helpers.js';

describe('sales API', () => {
    beforeEach(async () => {
        await resetDb();
    });

    afterAll(async () => {
        await closeConnections();
    });
    
    it('rejects a sale that ends before it starts', async() => {
        const token = await createUserAndLogin('admin@test.com','admin');
        const productRes = await request(app)
            .post('/api/v1/products')
            .set('Authorization', `Bearer ${token}`)
            .send({name: 'Phone', pricePaise:100000});
        expect(productRes.status).toBe(201);
        const saleRes = await request(app)
            .post('/api/v1/sales')
            .set('Authorization', `Bearer ${token}`)
            .send({productId: 1, salePricePaise: 80000, totalStock: 10, startsAt:"2026-12-20T20:00:00+05:30",
                   endsAt:   "2026-12-20T18:00:00+05:30"})
        expect(saleRes.status).toBe(400);
        expect(saleRes.body.error.code).toBe('INVALID_SALE_WINDOW'); 
    });
});