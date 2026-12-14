import {describe, it, expect, beforeEach, afterAll} from 'vitest';
import request from 'supertest';
import {app} from '../src/app.js';
import {pool} from '../src/config/db.js';
import { resetDb, createCustomers, createActiveSale, closeConnections } from './helpers.js';

describe('buy under concurrency', () => {
    beforeEach(async () => { await resetDb(); });
    afterAll(async () => { await closeConnections(); });

    it('never sells more than the stock', async () => {
        const STOCK = 50;
        const BUYERS = 200;

        const tokens = await createCustomers(BUYERS);
        const saleId = await createActiveSale(STOCK);

        await Promise.all(
            tokens.map((token) => 
                request(app)
                    .post(`/api/v1/sales/${saleId}/buy`)
                    .set('Authorization', `Bearer ${token}`)
            )
        );

        const {rows} =  await pool.query(
            'SELECT count(*)::int AS orders FROM orders WHERE sale_id = $1',
            [saleId]
        );
        console.log(`orders created: ${rows[0].orders} (stock was ${STOCK})`);

        expect(rows[0].orders).toBeLessThanOrEqual(STOCK);
    }, 30000);
})