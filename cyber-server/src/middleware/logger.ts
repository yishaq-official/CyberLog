import type { NextFunction, Request, Response } from "express";

/**
 * Lightweight structured JSON request logger.
 * Intentionally omits cookies, Authorization headers, request bodies, and
 * raw query strings so auth/reset tokens never leak into logs.
 */
export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const status = res.statusCode;
    // Avoid flooding logs with successful health probe checks
    if (req.path === "/api/v1/health" && status < 400) {
      return;
    }

    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const requestId = res.locals["requestId"];
    const entry: Record<string, unknown> = {
      ts: new Date().toISOString(),
      level: status >= 500 ? "error" : status >= 400 ? "warn" : "info",
      requestId: typeof requestId === "string" ? requestId : "unknown",
      method: req.method,
      path: req.path,
      status,
      durationMs: Math.round(durationMs * 100) / 100,
    };

    if (req.authUser?.id) {
      entry["userId"] = req.authUser.id;
    }

    console.log(JSON.stringify(entry));
  });

  next();
}
