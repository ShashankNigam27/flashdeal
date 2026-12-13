import { query } from "../../config/db.js";

export async function listOrdersByUser(userId){
    const {rows} = await query(`
        SELECT o.id, o.status, o.created_at,
        s.id AS sale_id, s.sale_price_paise,
        p.name AS product_name
        FROM orders o
        JOIN sales s ON s.id = o.sale_id
        JOIN products p ON p.id = s.product_id
        WHERE o.user_id = $1
        ORDER BY o.created_at DESC
        `, [userId]);
        return rows;
}