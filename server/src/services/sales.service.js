import { findProductById } from "../db/queries/products.js";
import { ApiError } from "../utils/ApiError.js";
import { findSaleById, createSale as insertSale } from "../db/queries/sales.js";

export async function createSale(data){
    //for sale creation product must exist
    const product = await findProductById(data.productId);
    if(!product){
        throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product does not exist');

    }

    //a sale price must be lower than the normal price
    if(data.salePricePaise>=product.price_paise){
        throw new ApiError(400, 'INVALID_SALE_PRICE', 'Sale Price must be lower than original price');
    }

    if(new Date(data.endsAt) <= new Date(data.startsAt)){
        throw new ApiError(400, 'INVALID_SALE_WINDOW', 'endsAt must be after the startsAt');
    }

    return insertSale(data);
}

export async function getSale(id){
    const sale = await findSaleById(id);

    if(!sale){
        throw new ApiError(404, 'SALE_NOT_FOUND', 'Sale not found');
    }
    return sale;
}