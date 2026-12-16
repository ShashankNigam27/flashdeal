import {Queue} from "bullmq";
import IORedis from "ioredis";
import { env } from "../config/env.js";

//BullMQ needs its own connection with this option set to null( it uses blocking commands)

export const queueConnection = new IORedis(env.REDIS_URL, {maxRetriesPerRequest: null })

export const ordersQueue = new Queue("orders", {connection : queueConnection})