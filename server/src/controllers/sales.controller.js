import { listActiveSales } from '../db/queries/sales.js';
import * as salesService from '../services/sales.service.js';

export async function listActive(req, res){
    const sales = await listActiveSales();

    res.json({sales});
}

export async function getById(req, res){
    const sale = await salesService.getSale(req.params.id);
    res.json({sale});
}

export async function create(req, res){
    const sale = await salesService.createSale(req.body);
    res.status(201).json({sale});
}