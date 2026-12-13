import { query } from "../../config/db.js";

export async function listActiveSales(){
    const {rows} = await query(
        `SELECT s.id, s.product_id, s.sale_price_paise, s.total_stock, s.stock_remaining, s.starts_at, s.ends_at, p.name, p.price_paise 
        FROM sales s 
        JOIN products p ON p.id = s.product_id 
        WHERE now() BETWEEN s.starts_at AND s.ends_at 
        ORDER BY s.ends_at ASC`
    );
    return rows;
}

export async function findSaleById(id){
    const {rows} = await query(`
        SELECT s.id, s.product_id, s.sale_price_paise, s.total_stock, s.stock_remaining, s.starts_at, s.ends_at, p.name, p.description, p.price_paise 
        FROM sales s 
        JOIN products p ON p.id=s.product_id 
        WHERE s.id=$1`,
    [id]);
    return rows[0];
}

export async function createSale({productId, salePricePaise, totalStock, startsAt, endsAt}){
    const {rows} = await query(`
        INSERT INTO sales (product_id, sale_price_paise, total_stock, stock_remaining, starts_at, ends_at) 
        VALUES ($1,$2,$3,$3,$4,$5)
        RETURNING id, product_id, sale_price_paise, total_stock, stock_remaining, starts_at, ends_at
        `,[productId, salePricePaise, totalStock, startsAt, endsAt]);
        return rows[0];
    }