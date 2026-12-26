import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import type { Auth } from "../../config/auth.js";
import { createAuthGuards } from "../../middleware/auth.js";
import { createApiRateLimiter } from "../../middleware/rateLimit.js";
import { parseOrThrow } from "../../middleware/validate.js";
import { AppError } from "../../shared/errors.js";
import { ContentModel } from "../posts/model.js";
import { toContentDto, type ContentStore } from "../posts/repository.js";
import {
  BookmarkModel,
  CommentModel,
  REACTION_KINDS,
  ReactionModel,
  type CommentDocument,
  type ReactionKind,
} from "./model.js";

const MAX_COMMENT_DEPTH = 2;

export interface CommentRecord {
  id: string;
  contentId: string;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  parentId: string | null;
  depth: number;
  body: string;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommentStore {
  create(input: {
    contentId: string;
    authorId: string;
    authorName: string;
    authorHandle: string | null;
    parentId: string | null;
    depth: number;
    body: string;
  }): Promise<CommentRecord>;
  findById(id: string): Promise<CommentRecord | null>;
  listByContent(contentId: string, limit?: number): Promise<CommentRecord[]>;
  updateBody(id: string, body: string): Promise<CommentRecord | null>;
  softDelete(id: string): Promise<boolean>;
}

function toCommentDto(c: CommentRecord) {
  return {
    id: c.id,
    contentId: c.contentId,
    parentId: c.parentId,
    depth: c.depth,
    isDeleted: c.isDeleted,
    body: c.isDeleted ? "[deleted]" : c.body,
    author: c.isDeleted
      ? null
      : {
          id: c.authorId,
          name: c.authorName,
          handle: c.authorHandle,
        },
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

function mapCommentDoc(
  doc: CommentDocument & { _id: mongoose.Types.ObjectId },
): CommentRecord {
  return {
    id: doc._id.toString(),
    contentId: doc.contentId,
    authorId: doc.authorId,
    authorName: doc.authorName,
    authorHandle: doc.authorHandle ?? null,
    parentId: doc.parentId ?? null,
    depth: doc.depth,
    body: doc.body,
    isDeleted: doc.isDeleted === true,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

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

export function createMongoCommentStore(): CommentStore {
  return {
    async create(input) {
      const created = await CommentModel.create({
        schemaVersion: 1,
        ...input,
        isDeleted: false,
      });
      if (mongoose.isValidObjectId(input.contentId)) {
        await ContentModel.updateOne(
          { _id: input.contentId },
          { $inc: { "stats.comments": 1 } },
        );
      }
      return mapCommentDoc(
        created.toObject() as CommentDocument & { _id: mongoose.Types.ObjectId },
      );
    },

    async findById(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await CommentModel.findById(id).lean();
      return doc
        ? mapCommentDoc(
            doc as CommentDocument & { _id: mongoose.Types.ObjectId },
          )
        : null;
    },

    async listByContent(contentId, limit = 100) {
      const docs = await CommentModel.find({ contentId })
        .sort({ createdAt: 1, _id: 1 })
        .limit(Math.min(Math.max(1, limit), 200))
        .lean();
      return docs.map((d) =>
        mapCommentDoc(d as CommentDocument & { _id: mongoose.Types.ObjectId }),
      );
    },

    async updateBody(id, body) {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await CommentModel.findByIdAndUpdate(
        id,
        { $set: { body } },
        { returnDocument: "after" },
      ).lean();
      return updated
        ? mapCommentDoc(
            updated as CommentDocument & { _id: mongoose.Types.ObjectId },
          )
        : null;
    },

    async softDelete(id) {
      if (!mongoose.isValidObjectId(id)) return false;
      const updated = await CommentModel.findOneAndUpdate(
        { _id: id, isDeleted: false },
        { $set: { isDeleted: true, body: "" } },
        { returnDocument: "before" },
      ).lean();
      if (!updated) return false;
      if (mongoose.isValidObjectId(updated.contentId)) {
        await ContentModel.updateOne(
          { _id: updated.contentId, "stats.comments": { $gt: 0 } },
          { $inc: { "stats.comments": -1 } },
        );
      }
      return true;
    },
  };
}

const contentIdParamSchema = z.object({
  contentId: z.string().trim().min(1).max(120),
});

const commentIdParamSchema = z.object({
  commentId: z.string().trim().min(1).max(120),
});

const createCommentSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, "Comment cannot be empty")
      .max(2000, "Comment must be at most 2000 characters"),
    parentId: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

const updateCommentSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, "Comment cannot be empty")
      .max(2000, "Comment must be at most 2000 characters"),
  })
  .strict();

const reactionParamSchema = z.object({
  contentId: z.string().trim().min(1).max(120),
  kind: z.enum(REACTION_KINDS),
});

export function createEngagementRouter(
  contentStore: ContentStore,
  bookmarkStore: BookmarkStore,
  auth: Auth,
  reactionStore?: ReactionStore,
  commentStore?: CommentStore,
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

  if (commentStore) {
    const commentLimiter = createApiRateLimiter(20);

    router.get("/content/:contentId/comments", async (req, res, next) => {
      try {
        const { contentId } = parseOrThrow(contentIdParamSchema, req.params);
        const content = await contentStore.findById(contentId);
        if (!content || content.status !== "published") {
          next(new AppError(404, "CONTENT_NOT_FOUND", "Content not found"));
          return;
        }
        const comments = await commentStore.listByContent(contentId, 100);
        res.status(200).json({ comments: comments.map(toCommentDto) });
      } catch (err) {
        next(err);
      }
    });

    router.post(
      "/content/:contentId/comments",
      commentLimiter,
      requireAuth,
      async (req, res, next) => {
        try {
          const { contentId } = parseOrThrow(contentIdParamSchema, req.params);
          const input = parseOrThrow(
            createCommentSchema,
            req.body,
            "Invalid comment payload",
          );
          const content = await contentStore.findById(contentId);
          if (!content || content.status !== "published") {
            next(new AppError(404, "CONTENT_NOT_FOUND", "Content not found"));
            return;
          }

          let depth = 0;
          let parentId: string | null = null;
          if (input.parentId !== undefined) {
            const parent = await commentStore.findById(input.parentId);
            if (!parent || parent.contentId !== contentId || parent.isDeleted) {
              next(
                new AppError(
                  400,
                  "INVALID_PARENT",
                  "Parent comment does not exist on this post",
                ),
              );
              return;
            }
            if (parent.depth >= MAX_COMMENT_DEPTH) {
              next(
                new AppError(
                  400,
                  "MAX_DEPTH_EXCEEDED",
                  `Replies cannot exceed depth ${MAX_COMMENT_DEPTH}`,
                ),
              );
              return;
            }
            depth = parent.depth + 1;
            parentId = parent.id;
          }

          const user = req.authUser!;
          const created = await commentStore.create({
            contentId,
            authorId: user.id,
            authorName: user.name,
            authorHandle: user.handle,
            parentId,
            depth,
            body: input.body,
          });
          res.status(201).json({ comment: toCommentDto(created) });
        } catch (err) {
          next(err);
        }
      },
    );

    router.patch(
      "/comments/:commentId",
      requireAuth,
      async (req, res, next) => {
        try {
          const { commentId } = parseOrThrow(commentIdParamSchema, req.params);
          const { body } = parseOrThrow(
            updateCommentSchema,
            req.body,
            "Invalid comment update payload",
          );

          const existing = await commentStore.findById(commentId);
          if (!existing) {
            next(new AppError(404, "COMMENT_NOT_FOUND", "Comment not found"));
            return;
          }
          if (existing.authorId !== req.authUser!.id) {
            next(
              new AppError(
                403,
                "FORBIDDEN",
                "You can only edit your own comments",
              ),
            );
            return;
          }
          if (existing.isDeleted) {
            next(
              new AppError(
                409,
                "INVALID_STATE",
                "Deleted comments cannot be edited",
              ),
            );
            return;
          }

          const updated = await commentStore.updateBody(commentId, body);
          res.status(200).json({ comment: toCommentDto(updated!) });
        } catch (err) {
          next(err);
        }
      },
    );

    router.delete(
      "/comments/:commentId",
      requireAuth,
      async (req, res, next) => {
        try {
          const { commentId } = parseOrThrow(commentIdParamSchema, req.params);
          const existing = await commentStore.findById(commentId);
          if (!existing) {
            next(new AppError(404, "COMMENT_NOT_FOUND", "Comment not found"));
            return;
          }
          const user = req.authUser!;
          const isStaff = user.role === "moderator" || user.role === "admin";
          if (existing.authorId !== user.id && !isStaff) {
            next(
              new AppError(
                403,
                "FORBIDDEN",
                "You do not have permission to delete this comment",
              ),
            );
            return;
          }
          await commentStore.softDelete(commentId);
          res.status(204).end();
        } catch (err) {
          next(err);
        }
      },
    );
  }

  return router;
}
