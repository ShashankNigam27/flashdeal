import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { naiveBuy } from "./strategies/naive.js";
import { rowLockBuy } from "./strategies/rowlock.js";
import { atomicBuy } from "./strategies/atomic.js";
import { naiveTxBuy } from './strategies/naive-tx.js';
import { redisBuy } from "./strategies/redis.js";

//strategy name -> function. in later phases i'll add rowlock, atomic, redis

const strategies = {
    naive: naiveBuy,
    rowlock: rowLockBuy,
    atomic: atomicBuy,
    'naive-tx': naiveTxBuy,
    redis: redisBuy,

    //here
}

export async function buy({userId, saleId, idempotencyKey}){
    const strategy = strategies[env.BUY_STRATEGY];

    if(!strategy){
        throw new ApiError(500, 'UNKNOWN_STRATEGY', `NO strategy named ${env.BUY_STRATEGY}`);
    }

    return strategy({userId, saleId, idempotencyKey});
}