import { findProductById, createProduct, listProducts } from '../db/queries/products.js';
import {ApiError} from  '../utils/ApiError.js';
import { cached, cacheKeys } from "../utils/cache.js";

//show me the products(page by page)
export async function list(req, res){
    const page = Number(req.query.page) || 1;
    const limit = Math.min(Number(req.query.limit) || 10, 50);

    const items = await listProducts({page, limit});
    res.json({items, page, limit});
}

//2 show the product 5
export async function getById(req, res){
    const product = await cached(cacheKeys.product(req.params.id), 30, () => findProductById(req.params.id));
    if(!product) throw new ApiError(404, 'NOT_FOUND', 'Product Not Found');
    res.json({product});

}

//3 add this new product - only admin
export async function create(req, res){
    const product = await createProduct(req.body);
    res.status(201).json({product});
}