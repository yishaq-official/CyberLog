import { toNodeHandler } from "better-auth/node";
import express, { type Express } from "express";
import type { Auth } from "./config/auth.js";
import { isDatabaseReady } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/logger.js";
import {
  createApiRateLimiter,
  createAuthRateLimiter,
} from "./middleware/rateLimit.js";
import {
  createCorsMiddleware,
  requestIdMiddleware,
  securityHeaders,
} from "./middleware/security.js";
import {
  createAdvisoriesRouter,
  type AdvisoryStore,
} from "./modules/advisories/routes.js";
import { createAuthRouter } from "./modules/auth/routes.js";
import { createSeoRouter } from "./modules/seo/routes.js";
import {
  createDiscoveryRouter,
  type DiscoveryStore,
} from "./modules/discovery/routes.js";
import {
  createEngagementRouter,
  type BookmarkStore,
  type CommentStore,
  type ReactionStore,
} from "./modules/engagement/routes.js";
import {
  createModerationRouter,
  type AuditLogStore,
  type ReportStore,
} from "./modules/moderation/routes.js";
import {
  createNewsletterRouter,
  type NewsletterStore,
} from "./modules/newsletter/routes.js";
import type { ContentStore } from "./modules/posts/repository.js";
import { createPostsRouter } from "./modules/posts/routes.js";
import { createTopicsRouter } from "./modules/topics/routes.js";
import type { TopicStore } from "./modules/topics/seedData.js";
import type { ProfileStore } from "./modules/users/repository.js";
import { createUsersRouter } from "./modules/users/routes.js";

export interface AppOptions {
  clientOrigin: string;
  auth?: Auth;
  profileStore?: ProfileStore;
  topicStore?: TopicStore;
  discoveryStore?: DiscoveryStore;
  contentStore?: ContentStore;
  auditLogStore?: AuditLogStore;
  reportStore?: ReportStore;
  bookmarkStore?: BookmarkStore;
  reactionStore?: ReactionStore;
  commentStore?: CommentStore;
  newsletterStore?: NewsletterStore;
  advisoryStore?: AdvisoryStore;
  isDbReady?: () => boolean;
  authRateLimitMax?: number;
  apiRateLimitMax?: number;
}

export function createApp(options: AppOptions): Express {
  const app = express();
  const checkDbReady = options.isDbReady ?? isDatabaseReady;

  app.disable("x-powered-by");

  app.use(requestIdMiddleware);
  app.use(requestLogger);
  app.use(securityHeaders);
  app.use(createCorsMiddleware(options.clientOrigin));

  // Better Auth MUST be mounted BEFORE express.json() so it reads the raw body.
  // Express 5 requires `{*splat}` wildcard syntax instead of bare `*`.
  if (options.auth) {
    app.all(
      "/api/auth/{*splat}",
      createAuthRateLimiter(options.authRateLimitMax),
      toNodeHandler(options.auth),
    );
  }

  app.use(express.json({ limit: "1mb" }));
  app.use("/api/v1", createApiRateLimiter(options.apiRateLimitMax));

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

  if (options.auth) {
    app.use("/api/v1/auth", createAuthRouter(options.auth));
  }

  if (options.profileStore) {
    app.use("/api/v1", createUsersRouter(options.profileStore, options.auth));
  }

  if (options.topicStore) {
    app.use("/api/v1", createTopicsRouter(options.topicStore));
  }

  // Mount discovery BEFORE posts so GET /content/featured is not captured by /content/:slug
  if (options.discoveryStore) {
    app.use("/api/v1", createDiscoveryRouter(options.discoveryStore));
  }

  if (options.contentStore) {
    app.use(createSeoRouter(options.contentStore, options.clientOrigin));
    app.use("/api/v1", createPostsRouter(options.contentStore, options.auth));
  }

  if (options.contentStore && options.auditLogStore && options.auth) {
    app.use(
      "/api/v1",
      createModerationRouter(
        options.contentStore,
        options.auditLogStore,
        options.auth,
        options.reportStore,
      ),
    );
  }

  if (options.contentStore && options.bookmarkStore && options.auth) {
    app.use(
      "/api/v1",
      createEngagementRouter(
        options.contentStore,
        options.bookmarkStore,
        options.auth,
        options.reactionStore,
        options.commentStore,
      ),
    );
  }

  if (options.newsletterStore) {
    app.use("/api/v1", createNewsletterRouter(options.newsletterStore));
  }

  if (options.advisoryStore) {
    app.use("/api/v1", createAdvisoriesRouter(options.advisoryStore, options.auth));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
