import {logger} from './config/logger.js';
import {redis} from './config/redis.js';
import {pinoHttp} from 'pino-http';
import {pool} from './config/db.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './middlewares/error.js';
import { requireAuth } from './middlewares/auth.js';
import { authRouter } from './routes/auth.routes.js';
import { productsRouter } from './routes/product.routes.js';
import * as authController from './controllers/auth.controller.js';
import { salesRouter } from './routes/sales.routes.js';
import * as ordersController from './controllers/order.controller.js';

export const app = express();


//1 global middlewares: runs on every request in this order
app.use(helmet());
app.use(cors({origin: 'http://localhost:5173'}));
app.use(express.json({limit:'100kb'}));
app.use(pinoHttp({logger}));

//2 health check api to check postgres and redis are alive
app.get('/health', async(req, res) => {
    await pool.query('SELECT 1');
    await redis.ping(); //asks redis are you alive
    res.json({status: 'ok'});
})

//3 router below eg app.use('/api/v1/auth'), later
app.use('/api/v1/auth', authRouter);
app.get('/api/v1/me', requireAuth, authController.me);
app.use('/api/v1/products', productsRouter);
app.use('/api/v1/sales', salesRouter);
app.get('/api/v1/orders/me', requireAuth, ordersController.myOrders);


//4 404 for any route that didnt match above

app.use((req, res) => {
    res.status(404).json({error: {code: 'NOT_FOUND', message: 'Route Not Found'}});
});





//5 error handling 
app.use(errorHandler);

