import { Router } from "express";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import {z} from 'zod';
import { validate } from "../middlewares/validate.js";
import { idempotency } from "../middlewares/idempotency.js";
import * as salesController from "../controllers/sales.controller.js";

const saleSchema = z.object({
    productId: z.number().int().positive(),
    salePricePaise: z.number().int().positive(),
    totalStock: z.number().int().positive(),
    startsAt: z.iso.datetime({offset: true}),
    endsAt: z.iso.datetime({offset: true}),
});

export const salesRouter = Router();

salesRouter.get('/active',salesController.listActive);
salesRouter.get('/:id', salesController.getById);
salesRouter.post(
    '/',
    requireAuth,
    requireRole('admin'),
    validate(saleSchema),
    salesController.create
);
salesRouter.post('/:id/buy',requireAuth, idempotency, salesController.buy);
