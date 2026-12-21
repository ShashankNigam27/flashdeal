import { listActiveSales } from '../db/queries/sales.js';
import * as salesService from '../services/sales.service.js';
import * as buyService from '../services/buy.service.js';
import { cached, invalidate, cacheKeys } from "../utils/cache.js";

export async function listActive(req, res){
    const sales = await cached(cacheKeys.activeSales, 30, () => listActiveSales());   

    res.json({sales});
}

export async function getById(req, res){
    const sale = await salesService.getSale(req.params.id);
    res.json({sale});
}

export async function create(req, res){
    const sale = await salesService.createSale(req.body);
    await invalidate(cacheKeys.activeSales);
    res.status(201).json({sale});
}

export async function buy(req, res){
    const result = await buyService.buy({ userId: req.user.id, saleId: req.params.id,
        idempotencyKey: req.get("Idempotency-Key") ?? null,
     });
res.status(result.status === "RESERVED" ? 202 : 201).json(result);
}