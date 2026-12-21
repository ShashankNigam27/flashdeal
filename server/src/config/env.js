import dotenv from 'dotenv';
import { z } from 'zod';
//tests use .env.test (test database) everything else uses env

dotenv.config({path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env'});

//1. describing what a valid environment looks like
const schema = z.object({
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string(),
    REDIS_URL: z.string(),
    JWT_SECRET: z.string().min(16),
    JWT_EXPIRES_IN: z.string().default('1h'),
    BUY_STRATEGY: z.enum(['naive','naive-tx', 'rowlock', 'atomic', 'redis']).default('naive'),
    ISOLATION_LEVEL: z.enum(['READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE']).default('READ COMMITTED'),
    PG_POOL_MAX: z.coerce.number().default(10),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    CACHE_ENABLED: z.enum(["true", "false"]).default("true"),
});

//2. check process.env against the schema, without throwing
const result = schema.safeParse(process.env);

//3. if invalid, show whats wrong and stop the app
if(!result.success){
    console.error('invalid environment variables:');
    for(const issue of result.error.issues){
        console.error(` ${issue.path.join('.')}: ${issue.message}`);

    }
    process.exit(1);
}

//4 export the validated value locked against changes
export const env = Object.freeze(result.data);
