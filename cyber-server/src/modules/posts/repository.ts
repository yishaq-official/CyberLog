import mongoose from "mongoose";
import {
  ContentModel,
  type ContentDocument,
  type ContentStats,
  type ContentStatus,
  type ContentType,
  type Difficulty,
} from "./model.js";

export interface ContentRecord {
  id: string;
  type: ContentType;
  status: ContentStatus;
  slug: string;
  title: string;
  summary: string;
  bodyMarkdown: string;
  coverImageUrl: string | null;
  readTimeMinutes: number;
  authorId: string;
  authorName: string;
  authorHandle: string | null;
  topic: string;
  tags: string[];
  difficulty: Difficulty;
  meta: Record<string, unknown>;
  stats: ContentStats;
  featured: boolean;
  reviewNote: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CreateContentRecordInput = Omit<
  ContentRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateContentRecordPatch = Partial<
  Pick<
    ContentRecord,
    | "title"
    | "summary"
    | "bodyMarkdown"
    | "coverImageUrl"
    | "readTimeMinutes"
    | "topic"
    | "tags"
    | "difficulty"
    | "meta"
    | "status"
    | "publishedAt"
    | "reviewNote"
  >
>;

export interface ContentStore {
  create(input: CreateContentRecordInput): Promise<ContentRecord>;
  findById(id: string): Promise<ContentRecord | null>;
  findBySlug(slug: string): Promise<ContentRecord | null>;
  listByAuthor(
    authorId: string,
    status?: ContentStatus,
  ): Promise<ContentRecord[]>;
  listByStatus(
    status: ContentStatus,
    limit?: number,
  ): Promise<ContentRecord[]>;
  updateById(
    id: string,
    patch: UpdateContentRecordPatch,
  ): Promise<ContentRecord | null>;
  deleteById(id: string): Promise<boolean>;
}

export function toContentDto(record: ContentRecord) {
  return {
    id: record.id,
    type: record.type,
    status: record.status,
    slug: record.slug,
    title: record.title,
    summary: record.summary,
    bodyMarkdown: record.bodyMarkdown,
    coverImageUrl: record.coverImageUrl,
    readTimeMinutes: record.readTimeMinutes,
    author: {
      id: record.authorId,
      name: record.authorName,
      handle: record.authorHandle,
    },
    topic: record.topic,
    tags: record.tags,
    difficulty: record.difficulty,
    meta: record.meta,
    stats: record.stats,
    featured: record.featured,
    reviewNote: record.reviewNote,
    publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function mapMongoDoc(
  doc: ContentDocument & { _id: mongoose.Types.ObjectId },
): ContentRecord {
  return {
    id: doc._id.toString(),
    type: doc.type,
    status: doc.status,
    slug: doc.slug,
    title: doc.title,
    summary: doc.summary,
    bodyMarkdown: doc.bodyMarkdown,
    coverImageUrl: doc.coverImageUrl ?? null,
    readTimeMinutes: doc.readTimeMinutes,
    authorId: doc.authorId,
    authorName: doc.authorName,
    authorHandle: doc.authorHandle ?? null,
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
    reviewNote: doc.reviewNote ?? null,
    publishedAt: doc.publishedAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function createMongoContentStore(): ContentStore {
  return {
    async create(input) {
      const created = await ContentModel.create({
        schemaVersion: 1,
        ...input,
      });
      return mapMongoDoc(
        created.toObject() as ContentDocument & {
          _id: mongoose.Types.ObjectId;
        },
      );
    },

    async findById(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ContentModel.findById(id).lean();
      if (!doc) return null;
      return mapMongoDoc(
        doc as ContentDocument & { _id: mongoose.Types.ObjectId },
      );
    },

    async findBySlug(slug) {
      const doc = await ContentModel.findOne({ slug }).lean();
      if (!doc) return null;
      return mapMongoDoc(
        doc as ContentDocument & { _id: mongoose.Types.ObjectId },
      );
    },

    async listByAuthor(authorId, status) {
      const filter: Record<string, unknown> = { authorId };
      if (status !== undefined) filter["status"] = status;

      const docs = await ContentModel.find(filter)
        .sort({ updatedAt: -1, _id: -1 })
        .limit(100)
        .lean();

      return docs.map((doc) =>
        mapMongoDoc(doc as ContentDocument & { _id: mongoose.Types.ObjectId }),
      );
    },

    async listByStatus(status, limit = 50) {
      const safeLimit = Math.min(Math.max(1, limit), 100);
      const docs = await ContentModel.find({ status })
        .sort({ updatedAt: 1, _id: 1 })
        .limit(safeLimit)
        .lean();

      return docs.map((doc) =>
        mapMongoDoc(doc as ContentDocument & { _id: mongoose.Types.ObjectId }),
      );
    },

    async updateById(id, patch) {
      if (!mongoose.isValidObjectId(id)) return null;

      const updated = await ContentModel.findByIdAndUpdate(
        id,
        { $set: patch },
        { returnDocument: "after", runValidators: true },
      ).lean();

      if (!updated) return null;
      return mapMongoDoc(
        updated as ContentDocument & { _id: mongoose.Types.ObjectId },
      );
    },

    async deleteById(id) {
      if (!mongoose.isValidObjectId(id)) return false;
      const deleted = await ContentModel.findByIdAndDelete(id).lean();
      return deleted !== null;
    },
  };
}
