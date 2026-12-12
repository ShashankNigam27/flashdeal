import Redis from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

//one shared redis connection for the whole app
export const redis = new Redis(env.REDIS_URL);

//log connection problems instead of crashing
redis.on('error',(err)=>{
    logger.error({err}, 'redis error');
});

redis.on('connect', ()=>{
    logger.info('redis connected');
});