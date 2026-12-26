import type { NextFunction, Request, Response } from "express";
import { AppError } from "../shared/errors.js";

interface ErrorBody {
  code: string;
  message: string;
  details?: Array<{ path: string; message: string }>;
  requestId: string;
}

function getRequestId(res: Response): string {
  const value = res.locals["requestId"];
  return typeof value === "string" ? value : "unknown";
}

export function notFoundHandler(req: Request, res: Response): void {
  const body: ErrorBody = {
    code: "NOT_FOUND",
    message: `Route not found: ${req.method} ${req.path}`,
    requestId: getRequestId(res),
  };
  res.status(404).json(body);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = getRequestId(res);

  if (err instanceof AppError) {
    const body: ErrorBody = {
      code: err.code,
      message: err.message,
      requestId,
      ...(err.details !== undefined ? { details: err.details } : {}),
    };
    res.status(err.statusCode).json(body);
    return;
  }

  // Handle malformed JSON request bodies cleanly
  if (
    err instanceof SyntaxError &&
    "status" in err &&
    err.status === 400 &&
    "body" in err
  ) {
    const body: ErrorBody = {
      code: "INVALID_JSON",
      message: "Request body contains invalid JSON",
      requestId,
    };
    res.status(400).json(body);
    return;
  }

  console.error(`[error] requestId=${requestId}`, err);

  const body: ErrorBody = {
    code: "INTERNAL_ERROR",
    message: "An unexpected error occurred",
    requestId,
  };
  res.status(500).json(body);
}
