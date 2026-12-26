import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import type { Auth } from "../../config/auth.js";
import { createAuthGuards } from "../../middleware/auth.js";
import { parseOrThrow } from "../../middleware/validate.js";
import { AppError } from "../../shared/errors.js";
import { ContentModel } from "../posts/model.js";
import { toContentDto, type ContentStore } from "../posts/repository.js";
import {
  BookmarkModel,
  REACTION_KINDS,
  ReactionModel,
  type ReactionKind,
} from "./model.js";

export interface BookmarkStore {
  add(userId: string, contentId: string): Promise<{ created: boolean }>;
  remove(userId: string, contentId: string): Promise<{ removed: boolean }>;
  has(userId: string, contentId: string): Promise<boolean>;
  listContentIdsByUser(userId: string, limit?: number): Promise<string[]>;
}

export interface ReactionStore {
  add(
    userId: string,
    contentId: string,
    kind: ReactionKind,
  ): Promise<{ created: boolean }>;
  remove(
    userId: string,
    contentId: string,
    kind: ReactionKind,
  ): Promise<{ removed: boolean }>;
  listByUserForContent(userId: string, contentId: string): Promise<ReactionKind[]>;
}

export function createMongoBookmarkStore(): BookmarkStore {
  return {
    async add(userId, contentId) {
      const result = await BookmarkModel.updateOne(
        { userId, contentId },
        { $setOnInsert: { schemaVersion: 1, userId, contentId } },
        { upsert: true },
      );
      const created = result.upsertedCount === 1;
      if (created && mongoose.isValidObjectId(contentId)) {
        await ContentModel.updateOne(
          { _id: contentId },
          { $inc: { "stats.bookmarks": 1 } },
        );
      }
      return { created };
    },

    async remove(userId, contentId) {
      const result = await BookmarkModel.deleteOne({ userId, contentId });
      const removed = result.deletedCount === 1;
      if (removed && mongoose.isValidObjectId(contentId)) {
        await ContentModel.updateOne(
          { _id: contentId, "stats.bookmarks": { $gt: 0 } },
          { $inc: { "stats.bookmarks": -1 } },
        );
      }
      return { removed };
    },

    async has(userId, contentId) {
      const doc = await BookmarkModel.findOne({ userId, contentId })
        .select({ _id: 1 })
        .lean();
      return doc !== null;
    },

    async listContentIdsByUser(userId, limit = 50) {
      const docs = await BookmarkModel.find({ userId })
        .sort({ createdAt: -1, _id: -1 })
        .limit(Math.min(Math.max(1, limit), 100))
        .select({ _id: 0, contentId: 1 })
        .lean();
      return docs.map((d) => d.contentId);
    },
  };
}

export function createMongoReactionStore(): ReactionStore {
  return {
    async add(userId, contentId, kind) {
      const result = await ReactionModel.updateOne(
        { userId, contentId, kind },
        { $setOnInsert: { schemaVersion: 1, userId, contentId, kind } },
        { upsert: true },
      );
      const created = result.upsertedCount === 1;
      if (created && mongoose.isValidObjectId(contentId)) {
        await ContentModel.updateOne(
          { _id: contentId },
          { $inc: { "stats.reactions": 1 } },
        );
      }
      return { created };
    },

    async remove(userId, contentId, kind) {
      const result = await ReactionModel.deleteOne({ userId, contentId, kind });
      const removed = result.deletedCount === 1;
      if (removed && mongoose.isValidObjectId(contentId)) {
        await ContentModel.updateOne(
          { _id: contentId, "stats.reactions": { $gt: 0 } },
          { $inc: { "stats.reactions": -1 } },
        );
      }
      return { removed };
    },

    async listByUserForContent(userId, contentId) {
      const docs = await ReactionModel.find({ userId, contentId })
        .select({ _id: 0, kind: 1 })
        .lean();
      return docs.map((d) => d.kind);
    },
  };
}

const contentIdParamSchema = z.object({
  contentId: z.string().trim().min(1).max(120),
});

const reactionParamSchema = z.object({
  contentId: z.string().trim().min(1).max(120),
  kind: z.enum(REACTION_KINDS),
});

export function createEngagementRouter(
  contentStore: ContentStore,
  bookmarkStore: BookmarkStore,
  auth: Auth,
  reactionStore?: ReactionStore,
): Router {
  const router = Router();
  const { requireAuth } = createAuthGuards(auth);

  router.get("/me/bookmarks", requireAuth, async (req, res, next) => {
    try {
      const contentIds = await bookmarkStore.listContentIdsByUser(
        req.authUser!.id,
        50,
      );
      const records = await Promise.all(
        contentIds.map((id) => contentStore.findById(id)),
      );
      // Only return currently published items (never leak archived/unpublished posts)
      const items = records
        .filter((r) => r !== null && r.status === "published")
        .map((r) => toContentDto(r!));

      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/me/bookmarks/:contentId/status",
    requireAuth,
    async (req, res, next) => {
      try {
        const { contentId } = parseOrThrow(contentIdParamSchema, req.params);
        const bookmarked = await bookmarkStore.has(req.authUser!.id, contentId);
        res.status(200).json({ bookmarked });
      } catch (err) {
        next(err);
      }
    },
  );

  router.put(
    "/me/bookmarks/:contentId",
    requireAuth,
    async (req, res, next) => {
      try {
        const { contentId } = parseOrThrow(contentIdParamSchema, req.params);
        const content = await contentStore.findById(contentId);
        if (!content || content.status !== "published") {
          next(new AppError(404, "CONTENT_NOT_FOUND", "Content not found"));
          return;
        }

        await bookmarkStore.add(req.authUser!.id, contentId);
        res.status(200).json({ bookmarked: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    "/me/bookmarks/:contentId",
    requireAuth,
    async (req, res, next) => {
      try {
        const { contentId } = parseOrThrow(contentIdParamSchema, req.params);
        await bookmarkStore.remove(req.authUser!.id, contentId);
        res.status(200).json({ bookmarked: false });
      } catch (err) {
        next(err);
      }
    },
  );

  if (reactionStore) {
    router.get(
      "/content/:contentId/reactions/me",
      requireAuth,
      async (req, res, next) => {
        try {
          const { contentId } = parseOrThrow(contentIdParamSchema, req.params);
          const kinds = await reactionStore.listByUserForContent(
            req.authUser!.id,
            contentId,
          );
          res.status(200).json({ kinds });
        } catch (err) {
          next(err);
        }
      },
    );

    router.put(
      "/content/:contentId/reactions/:kind",
      requireAuth,
      async (req, res, next) => {
        try {
          const { contentId, kind } = parseOrThrow(
            reactionParamSchema,
            req.params,
            "Invalid reaction parameters",
          );
          const content = await contentStore.findById(contentId);
          if (!content || content.status !== "published") {
            next(new AppError(404, "CONTENT_NOT_FOUND", "Content not found"));
            return;
          }

          await reactionStore.add(req.authUser!.id, contentId, kind);
          res.status(200).json({ kind, active: true });
        } catch (err) {
          next(err);
        }
      },
    );

    router.delete(
      "/content/:contentId/reactions/:kind",
      requireAuth,
      async (req, res, next) => {
        try {
          const { contentId, kind } = parseOrThrow(
            reactionParamSchema,
            req.params,
            "Invalid reaction parameters",
          );
          await reactionStore.remove(req.authUser!.id, contentId, kind);
          res.status(200).json({ kind, active: false });
        } catch (err) {
          next(err);
        }
      },
    );
  }

  return router;
}
