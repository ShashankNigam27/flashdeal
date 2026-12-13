import { listOrdersByUser } from "../db/queries/orders.js";

export async function myOrders(req, res){
    const orders = await listOrdersByUser(req.user.id);
    res.json({orders});

}