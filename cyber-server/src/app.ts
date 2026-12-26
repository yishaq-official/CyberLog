import express, { type Express } from "express";
import { isDatabaseReady } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import {
  createCorsMiddleware,
  requestIdMiddleware,
  securityHeaders,
} from "./middleware/security.js";

export interface AppOptions {
  clientOrigin: string;
  isDbReady?: () => boolean;
}

export function createApp(options: AppOptions): Express {
  const app = express();
  const checkDbReady = options.isDbReady ?? isDatabaseReady;

  app.disable("x-powered-by");

  app.use(requestIdMiddleware);
  app.use(securityHeaders);
  app.use(createCorsMiddleware(options.clientOrigin));

  // Step 1.2 mounts Better Auth here using app.all("/api/auth/{*splat}", ...)
  // BEFORE express.json() so raw request bodies remain intact.

  app.use(express.json({ limit: "1mb" }));

  app.get("/api/v1/health", (_req, res) => {
    const dbReady = checkDbReady();
    const requestId = res.locals["requestId"];

    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? "ok" : "degraded",
      db: dbReady ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
      requestId: typeof requestId === "string" ? requestId : "unknown",
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
