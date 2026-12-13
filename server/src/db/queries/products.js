import { query } from '../../config/db.js';

//page-based pagination
export async function listProducts({page, limit}){
    const offset = (page-1)*limit;

    const {rows} = await query(
        `SELECT id, name, description, price_paise, image_url, created_at
        FROM products
        ORDER BY id DESC
        LIMIT $1 OFFSET $2`,
        [limit, offset]
    );
    return rows;
}

export async function findProductById(id){
    const {rows} = await query(
        `SELECT id, name, description, price_paise, image_url, created_at
        FROM products
        WHERE id = $1`,
        [id]
    );
    return rows[0];
}

export async function createProduct({name, description, pricePaise, imageUrl}){
    const {rows} = await query(`
        INSERT INTO products (name, description, price_paise, image_url) 
        VALUES ($1, $2, $3, $4)
        RETURNING id, name, description, price_paise, image_url, created_at
        `,
        [name, description, pricePaise, imageUrl ?? null]

    );
        return rows[0];
}