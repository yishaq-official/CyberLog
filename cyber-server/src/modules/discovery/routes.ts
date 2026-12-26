import { Router } from "express";
import type mongoose from "mongoose";
import { parseOrThrow } from "../../middleware/validate.js";
import { encodeCursor } from "../../shared/pagination.js";
import {
  ContentModel,
  type ContentDocument,
  type ContentStats,
  type ContentStatus,
  type ContentType,
  type Difficulty,
} from "../posts/model.js";
import {
  buildDiscoveryQuery,
  type BuiltDiscoveryQuery,
} from "./queryBuilder.js";
import { discoveryQuerySchema } from "./schema.js";

export interface ContentCardDto {
  id: string;
  type: ContentType;
  status: ContentStatus;
  slug: string;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  readTimeMinutes: number;
  author: {
    id: string;
    name: string;
    handle: string | null;
  };
  topic: string;
  tags: string[];
  difficulty: Difficulty;
  meta: Record<string, unknown>;
  stats: ContentStats;
  featured: boolean;
  publishedAt: string | null;
}

export interface DiscoveryStore {
  search(built: BuiltDiscoveryQuery): Promise<ContentCardDto[]>;
  listFeatured(limit: number): Promise<ContentCardDto[]>;
}

function mapCard(
  doc: Omit<ContentDocument, "bodyMarkdown"> & {
    _id: mongoose.Types.ObjectId;
  },
): ContentCardDto {
  return {
    id: doc._id.toString(),
    type: doc.type,
    status: doc.status,
    slug: doc.slug,
    title: doc.title,
    summary: doc.summary,
    coverImageUrl: doc.coverImageUrl ?? null,
    readTimeMinutes: doc.readTimeMinutes,
    author: {
      id: doc.authorId,
      name: doc.authorName,
      handle: doc.authorHandle ?? null,
    },
    topic: doc.topic,
    tags: [...doc.tags],
    difficulty: doc.difficulty,
    meta:
      doc.meta && typeof doc.meta === "object"
        ? { ...(doc.meta as Record<string, unknown>) }
        : {},
    stats: {
      views: doc.stats?.views ?? 0,
      bookmarks: doc.stats?.bookmarks ?? 0,
      reactions: doc.stats?.reactions ?? 0,
      comments: doc.stats?.comments ?? 0,
    },
    featured: doc.featured === true,
    publishedAt: doc.publishedAt ? doc.publishedAt.toISOString() : null,
  };
}

export function createMongoDiscoveryStore(): DiscoveryStore {
  return {
    async search(built) {
      const projection: Record<string, unknown> = { bodyMarkdown: 0 };
      if (built.usedTextSearch) {
        projection["score"] = { $meta: "textScore" };
      }

      const docs = await ContentModel.find(built.filter, projection)
        .sort(built.sort)
        .limit(built.limit + 1)
        .lean();

      return docs.map((doc) =>
        mapCard(
          doc as Omit<ContentDocument, "bodyMarkdown"> & {
            _id: mongoose.Types.ObjectId;
          },
        ),
      );
    },

    async listFeatured(limit) {
      const safeLimit = Math.min(Math.max(1, limit), 10);
      const docs = await ContentModel.find(
        { status: "published", featured: true },
        { bodyMarkdown: 0 },
      )
        .sort({ publishedAt: -1, _id: -1 })
        .limit(safeLimit)
        .lean();

      return docs.map((doc) =>
        mapCard(
          doc as Omit<ContentDocument, "bodyMarkdown"> & {
            _id: mongoose.Types.ObjectId;
          },
        ),
      );
    },
  };
}

export function createDiscoveryRouter(store: DiscoveryStore): Router {
  const router = Router();

  // MUST stay registered BEFORE /content/:slug so "featured" is not treated as a slug
  router.get("/content/featured", async (_req, res, next) => {
    try {
      const items = await store.listFeatured(3);
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.get("/content", async (req, res, next) => {
    try {
      const parsed = parseOrThrow(
        discoveryQuerySchema,
        req.query,
        "Invalid discovery filter parameters",
      );
      const built = buildDiscoveryQuery(parsed);
      const rawItems = await store.search(built);

      const hasMore = rawItems.length > built.limit;
      const items = hasMore ? rawItems.slice(0, built.limit) : rawItems;
      const last = items[items.length - 1];

      const nextCursor =
        hasMore &&
        parsed.sort === "latest" &&
        last &&
        last.publishedAt !== null
          ? encodeCursor({ publishedAt: last.publishedAt, id: last.id })
          : null;

      res.status(200).json({
        items,
        pageInfo: {
          limit: built.limit,
          hasMore,
          nextCursor,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
