import {redis} from "../config/redis.js";
import {ApiError} from "../utils/ApiError.js";

const TTL_SECONDS = 600; //remember the key for this much time

export async function idempotency(req, res, next){
    const key = req.get("Idempotency-Key"); 
    if(!key) return next();

    if(key.length > 100) throw new ApiError(400, "BAD_IDEMPOTENCY_KEY", "Key too long");

    const redisKey = `idem:${req.user.id}:${key}`;
    
    //try to claim the key: only succeeds if it dpesnt exist yet

    const claimed = await redis.set(redisKey, "pending", "NX", "EX", TTL_SECONDS);

    if(claimed==="OK"){

        //process normally, but save whatever response we send

        const originalJson = res.json.bind(res);
        res.json = (body) => {
            if (res.statusCode >= 500){
                redis.del(redisKey);
            }
            else {
                redis.set(redisKey, JSON.stringify({status: res.statusCode, body}),"EX", TTL_SECONDS
            );
            }
            return originalJson(body);
        };
        return next();
    }
    //we lost, someone already used this key
    const saved = await redis.get(redisKey);
    if(saved === "pending"){
        throw new ApiError(409, "REQUEST_IN_PROGRESS", "This request is already being processed");

    }
    const {status, body} = JSON.parse(saved);
    res.set("Idempotent-Replayed", "true");
    return res.status(status).json(body);
}