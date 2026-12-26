import { randomUUID } from "node:crypto";
import cors from "cors";
import helmet from "helmet";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../shared/errors.js";

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incoming = req.header("x-request-id");
  const requestId =
    incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();

  res.locals["requestId"] = requestId;
  res.setHeader("x-request-id", requestId);
  next();
}

export const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: "same-site" },
});

export function createCorsMiddleware(allowedOrigin: string) {
  return cors({
    origin(origin, callback) {
      // Allow non-browser / same-origin requests without an Origin header
      if (!origin || origin === allowedOrigin) {
        callback(null, true);
        return;
      }

      callback(
        new AppError(403, "CORS_FORBIDDEN", "Origin is not allowed by CORS"),
      );
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-request-id"],
  });
}
