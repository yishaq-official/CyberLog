import mongoose, { type SortOrder } from "mongoose";
import { decodeCursor } from "../../shared/pagination.js";
import type { DiscoveryQuery } from "./schema.js";

export interface BuiltDiscoveryQuery {
  filter: Record<string, unknown>;
  sort: Record<string, SortOrder | { $meta: "textScore" }>;
  limit: number;
  usedTextSearch: boolean;
}

export function buildDiscoveryQuery(query: DiscoveryQuery): BuiltDiscoveryQuery {
  // Always pin public discovery strictly to published content
  const filter: Record<string, unknown> = {
    status: "published",
  };

  if (query.type !== undefined) filter["type"] = query.type;
  if (query.topic !== undefined) filter["topic"] = query.topic;
  if (query.difficulty !== undefined) filter["difficulty"] = query.difficulty;
  if (query.featured !== undefined) {
    filter["featured"] = query.featured === "true";
  }

  if (query.tags && query.tags.length > 0) {
    filter["tags"] =
      query.tagsMode === "all" ? { $all: query.tags } : { $in: query.tags };
  }

  // Type-specific nested metadata filters (strictly allowlisted keys)
  if (query.pricingTier !== undefined) {
    filter["meta.pricingTier"] = query.pricingTier;
  }
  if (query.license !== undefined) filter["meta.license"] = query.license;
  if (query.platform !== undefined) filter["meta.platforms"] = query.platform;
  if (query.phase !== undefined) filter["meta.phase"] = query.phase;
  if (query.format !== undefined) filter["meta.format"] = query.format;
  if (query.resourceKind !== undefined) {
    filter["meta.resourceKind"] = query.resourceKind;
  }

  const usedTextSearch = Boolean(query.q);
  if (query.q) {
    // Safe MongoDB full-text index search — never raw unescaped $regex
    filter["$text"] = { $search: query.q };
  }

  // Keyset cursor pagination for deterministic latest ordering
  if (query.cursor && query.sort === "latest") {
    const cursor = decodeCursor(query.cursor);
    const cursorDate = new Date(cursor.publishedAt);
    const cursorId = mongoose.isValidObjectId(cursor.id)
      ? new mongoose.Types.ObjectId(cursor.id)
      : cursor.id;

    filter["$or"] = [
      { publishedAt: { $lt: cursorDate } },
      { publishedAt: cursorDate, _id: { $lt: cursorId } },
    ];
  }

  let sort: Record<string, SortOrder | { $meta: "textScore" }>;
  switch (query.sort) {
    case "popular":
      sort = { "stats.views": -1, publishedAt: -1, _id: -1 };
      break;
    case "most_bookmarked":
      sort = { "stats.bookmarks": -1, publishedAt: -1, _id: -1 };
      break;
    case "relevant":
      sort = usedTextSearch
        ? { score: { $meta: "textScore" }, publishedAt: -1, _id: -1 }
        : { publishedAt: -1, _id: -1 };
      break;
    case "latest":
    default:
      sort = { publishedAt: -1, _id: -1 };
      break;
  }

  return {
    filter,
    sort,
    limit: query.limit,
    usedTextSearch,
  };
}
