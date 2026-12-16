import { app } from './app.js';
import {logger } from './config/logger.js';
import {env} from './config/env.js';
import {redis } from './config/redis.js';
import {pool} from './config/db.js';

const server = app.listen({port: env.PORT, backlog: 2048}, () => {
    logger.info(`API listening on http://localhost:${env.PORT}`);

});

//graceful shutdown: finish in flight requests then close connection
async function shutdown(signal){
    logger.info({signal} , 'shutting down');
    server.close(async ()=>{
        await pool.end();
        await redis.quit();
        process.exit(0);
    });
}

process.on('SIGTERM', ()=> shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

