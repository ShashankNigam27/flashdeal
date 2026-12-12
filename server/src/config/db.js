import pg from 'pg';
import {logger} from './logger.js';
import {env} from './env.js';

//one shared pool of connections for the whole app
export const pool = new pg.Pool({
    connectionString: env.DATABASE_URL,
    max: env.PG_POOL_MAX,
});

//if idle conection breaks for example postgres restarts log it instead of crashign
pool.on('error',(err) => {
    logger.error({err}, 'Unexpected postgres pool error');
});

//helper function: run a query and warn if it is slow
export async function query(text, params){
    const start = Date.now();
    const result = await pool.query(text, params);
    const ms = Date.now() - start;
    if(ms>100){
        logger.warn({ms, text}, 'slow query');
    }
    return result;
}