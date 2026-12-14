import { query } from "../../config/db.js";
import { ApiError } from "../../utils/ApiError.js";

export async function naiveBuy({userId, saleId}){
    // read the sale
    const {rows} = await query(`
        SELECT stock_remaining, starts_at, ends_at FROM sales WHERE id = $1
        `, [saleId]
    );
    const sale = rows[0];

    //check if sale exists
    if(!sale) throw new ApiError(404, 'SALE_NOT_FOUND', 'Sale not found');

    const now = new Date();

    //check if sale exists but is not active
    if(now<sale.starts_at || now > sale.ends_at) throw new ApiError(409, 'SALE_NOT_ACTIVE', 'Sale is not active');


    if(sale.stock_remaining <= 0){
        throw new ApiError(409, 'SOLD_OUT', 'Sold Out');
    }

    //new stock in javascript then write it(the bug)
    const newStock = sale.stock_remaining - 1;
    await query(`UPDATE sales SET stock_remaining = $1 WHERE id = $2`, [newStock, saleId]);
    
    // create the order
    const result = await query(`
        INSERT INTO orders (user_id, sale_id, strategy)
        VALUES ($1, $2, 'naive')
        RETURNING id
        `, [userId, saleId]);

    return { orderId: result.rows[0].id, status:'confirmed'};
}