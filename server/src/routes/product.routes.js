import  {Router} from 'express';
import {z} from 'zod';
import { validate } from '../middlewares/validate.js';
import {requireAuth, requireRole} from '../middlewares/auth.js';
import * as productsController from '../controllers/product.controller.js';

const productSchema = z.object({
    name: z.string().min(1),
    description: z.string().default(''),
    pricePaise: z.number().int().positive(),
    imageUrl :z.url().optional(),
});

export const productsRouter = Router();

productsRouter.get('/', productsController.list);
productsRouter.get('/:id', productsController.getById);
productsRouter.post('/',
    requireAuth,
    requireRole('admin'),
    validate(productSchema),
    productsController.create,

);
