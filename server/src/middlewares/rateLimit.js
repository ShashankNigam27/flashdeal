import { redis } from "../config/redis.js";
import { ApiError } from "../utils/ApiError.js";


export function rateLimit({name, limit, windowSec}){
    return async (req, res, next) => {
        const nowSec = Math.floor(Date.now() / 1000);
        const window = Math.floor(nowSec / windowSec);
        const key = `rl:${name}:${req.user.id}:${window}`;

        const count = await redis.incr(key);
        if(count === 1) await redis.expire(key, windowSec);

        res.set("X-RateLimit-Limit", String(limit));
        res.set("X-RateLimit-Remaining", String(Math.max(0, limit-count)));

        if(count > limit) {
            const retryAfter = windowSec - (nowSec % windowSec);
            res.set("Retry-After", String(retryAfter));
            throw new ApiError(429, "RATE_LIMITED", "Too many attempts, slow down");

        }
        next();
    };
}