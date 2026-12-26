import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { createApiRateLimiter } from "../../middleware/rateLimit.js";
import { parseOrThrow } from "../../middleware/validate.js";
import { AppError } from "../../shared/errors.js";
import { NewsletterSubscriberModel } from "./model.js";

export interface NewsletterStore {
  upsertActive(email: string, tokenHash: string): Promise<void>;
  unsubscribeByTokenHash(tokenHash: string): Promise<boolean>;
}

export function hashNewsletterToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function generateNewsletterToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = randomBytes(32).toString("base64url");
  return { rawToken, tokenHash: hashNewsletterToken(rawToken) };
}

export function createMongoNewsletterStore(): NewsletterStore {
  return {
    async upsertActive(email, tokenHash) {
      await NewsletterSubscriberModel.updateOne(
        { email },
        {
          $set: {
            schemaVersion: 1,
            status: "active",
            unsubscribeTokenHash: tokenHash,
            subscribedAt: new Date(),
            unsubscribedAt: null,
          },
          $setOnInsert: { email },
        },
        { upsert: true },
      );
    },

    async unsubscribeByTokenHash(tokenHash) {
      const result = await NewsletterSubscriberModel.updateOne(
        { unsubscribeTokenHash: tokenHash, status: "active" },
        {
          $set: {
            status: "unsubscribed",
            unsubscribeTokenHash: null,
            unsubscribedAt: new Date(),
          },
        },
      );
      return result.modifiedCount === 1;
    },
  };
}

const subscribeSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254)
      .pipe(z.email("Enter a valid email address")),
  })
  .strict();

const unsubscribeSchema = z
  .object({
    token: z.string().trim().min(32).max(128),
  })
  .strict();

export function createNewsletterRouter(store: NewsletterStore): Router {
  const router = Router();
  const subscribeLimiter = createApiRateLimiter(10);

  router.post(
    "/newsletter/subscribe",
    subscribeLimiter,
    async (req, res, next) => {
      try {
        const { email } = parseOrThrow(
          subscribeSchema,
          req.body,
          "Enter a valid email address",
        );
        const { tokenHash } = generateNewsletterToken();
        await store.upsertActive(email, tokenHash);

        // Uniform response avoids revealing whether the email was already subscribed
        res.status(200).json({
          subscribed: true,
          message: "Channel confirmed. Watch your inbox on Sunday.",
        });
      } catch (err) {
        next(err);
      }
    },
  );

  // POST (not GET) prevents automated email link-scanners from unsubscribing readers
  router.post(
    "/newsletter/unsubscribe",
    subscribeLimiter,
    async (req, res, next) => {
      try {
        const { token } = parseOrThrow(
          unsubscribeSchema,
          req.body,
          "Invalid unsubscribe token",
        );
        const tokenHash = hashNewsletterToken(token);
        const removed = await store.unsubscribeByTokenHash(tokenHash);
        if (!removed) {
          next(
            new AppError(
              404,
              "TOKEN_NOT_FOUND",
              "Unsubscribe link is invalid or already used",
            ),
          );
          return;
        }
        res.status(200).json({ subscribed: false });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
