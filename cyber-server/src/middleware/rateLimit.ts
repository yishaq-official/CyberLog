import { rateLimit } from "express-rate-limit";

interface RateLimitOptions {
  windowMs: number;
  limit: number;
  message: string;
}

function createLimiter({ windowMs, limit, message }: RateLimitOptions) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler(_req, res) {
      const requestId = res.locals["requestId"];
      res.status(429).json({
        code: "RATE_LIMITED",
        message,
        requestId: typeof requestId === "string" ? requestId : "unknown",
      });
    },
  });
}

/**
 * Stricter limiter for authentication endpoints to deter brute-force and
 * credential-stuffing attacks. Note: in production behind a reverse proxy,
 * configure Express `trust proxy` to match the exact trusted proxy hop count.
 */
export function createAuthRateLimiter(limit = 30) {
  return createLimiter({
    windowMs: 15 * 60 * 1000,
    limit,
    message: "Too many authentication attempts. Please try again later.",
  });
}

export function createApiRateLimiter(limit = 120) {
  return createLimiter({
    windowMs: 60 * 1000,
    limit,
    message: "Too many requests. Please slow down and try again shortly.",
  });
}
