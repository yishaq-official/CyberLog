import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createAuth } from "./config/auth.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { createConsoleMailer } from "./config/mailer.js";
import { createMongoAdvisoryStore } from "./modules/advisories/routes.js";
import { createMongoDiscoveryStore } from "./modules/discovery/routes.js";
import {
  createMongoBookmarkStore,
  createMongoCommentStore,
  createMongoReactionStore,
} from "./modules/engagement/routes.js";
import {
  createMongoAuditLogStore,
  createMongoReportStore,
} from "./modules/moderation/routes.js";
import { createMongoNewsletterStore } from "./modules/newsletter/routes.js";
import { createMongoContentStore } from "./modules/posts/repository.js";
import { createMongoTopicStore } from "./modules/topics/routes.js";
import {
  createMongoProfileStore,
  ensureProfileIndexes,
} from "./modules/users/repository.js";

async function start(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);

  const client = mongoose.connection.getClient();
  const db = client.db();
  await ensureProfileIndexes(db);
  const profileStore = createMongoProfileStore(db);
  const topicStore = createMongoTopicStore();
  const discoveryStore = createMongoDiscoveryStore();
  const contentStore = createMongoContentStore();
  const auditLogStore = createMongoAuditLogStore();
  const reportStore = createMongoReportStore();
  const bookmarkStore = createMongoBookmarkStore();
  const reactionStore = createMongoReactionStore();
  const commentStore = createMongoCommentStore();
  const newsletterStore = createMongoNewsletterStore();
  const advisoryStore = createMongoAdvisoryStore();
  const mailer = createConsoleMailer(env.NODE_ENV);

  const auth = createAuth({
    db,
    client,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    clientOrigin: env.CLIENT_ORIGIN,
    nodeEnv: env.NODE_ENV,
    mailer,
    useTransactions: env.NODE_ENV === "production",
  });

  const app = createApp({
    clientOrigin: env.CLIENT_ORIGIN,
    auth,
    profileStore,
    topicStore,
    discoveryStore,
    contentStore,
    auditLogStore,
    reportStore,
    bookmarkStore,
    reactionStore,
    commentStore,
    newsletterStore,
    advisoryStore,
  });

  const server = app.listen(env.PORT, () => {
    console.log(
      `[server] CyberLog API listening on port ${env.PORT} (${env.NODE_ENV})`,
    );
  });

  const shutdown = (signal: string): void => {
    console.log(`[server] received ${signal}, shutting down...`);
    server.close(async (err) => {
      if (err) {
        console.error("[server] error closing HTTP server:", err);
        process.exit(1);
      }
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((err: unknown) => {
  console.error("[server] failed to start:", err);
  process.exit(1);
});
