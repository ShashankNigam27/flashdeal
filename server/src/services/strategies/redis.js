import { reserve, release } from "../stock.service.js";
import { ordersQueue } from "../../queues/orders.queue.js";
import { ApiError } from "../../utils/ApiError.js";

export async function redisBuy({userId, saleId, idempotencyKey}){
    const left = await reserve(saleId, userId);
    if(left === -3) throw new ApiError(409, "ALREADY_PURCHASED", "You have already bought this item")
    if(left === -2) throw new ApiError(404, "SALE_NOT_ACTIVE", "Sale not active");
    if(left === -1) throw new ApiError(409, "SOLD_OUT", "Sold out");

    try {
  await ordersQueue.add("create-order", { userId, saleId, idempotencyKey }, {
    attempts: 5,
    backoff: { type: "exponential", delay: 500 },
  });
} catch (err) {
  await release(saleId, userId);      // put the unit back, then let the error become a 500
  throw err;
}

    return {status: "RESERVED", saleId};
}