import { ApiError } from "../utils/ApiError.js";
import { logger } from "../config/logger.js";

//express treats the middleware with four argyments as an errorHandler
export function errorHandler(err, req, res, next) {
  //expected errors: send their status and code
  if (err.code === "23505") {                                
  if (err.constraint === "orders_one_per_user") {                          
    return res.status(409).json({ error: { code: "ALREADY_PURCHASED", message: "You already bought this item" } });
  }
  if (err.constraint === "orders_user_idem_unique") {
    return res.status(409).json({ error: { code: "DUPLICATE_REQUEST", message: "This request was already processed" } });
  }
}
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      error: { code: err.code, message: err.message },
    });
  }
  //unexpected errors(bugs, db down): log everything, tell the user nothing sensitive
  logger.error({ err }, "unhandled error");
  res.status(500).json({
    error: { code: "INTERNAL", message: "Something went wrong" },
  });
}
