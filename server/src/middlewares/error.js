import { ApiError } from "../utils/ApiError.js";
import { logger } from "../config/logger.js";

//express treats the middleware with four argyments as an errorHandler
export function errorHandler(err, req, res, next) {
  //expected errors: send their status and code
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
