import mongoose, { Schema, type Model } from "mongoose";

export const CONTENT_TYPES = [
  "blog",
  "tool",
  "course",
  "recommendation",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const CONTENT_STATUSES = [
  "draft",
  "pending_review",
  "published",
  "archived",
] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const DIFFICULTIES = [
  "beginner",
  "intermediate",
  "advanced",
] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export interface ContentStats {
  views: number;
  bookmarks: number;
  reactions: number;
  comments: number;
}

export interface ContentDocument {
  schemaVersion: number;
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

const contentStatsSchema = new Schema<ContentStats>(
  {
    views: { type: Number, default: 0, min: 0 },
    bookmarks: { type: Number, default: 0, min: 0 },
    reactions: { type: Number, default: 0, min: 0 },
    comments: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const contentSchema = new Schema<ContentDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    type: { type: String, required: true, enum: CONTENT_TYPES },
    status: {
      type: String,
      required: true,
      enum: CONTENT_STATUSES,
      default: "draft",
    },
    slug: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    summary: { type: String, required: true, trim: true, maxlength: 360 },
    bodyMarkdown: { type: String, required: true, maxlength: 100000 },
    coverImageUrl: { type: String, default: null },
    readTimeMinutes: { type: Number, required: true, min: 1, default: 1 },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true, trim: true },
    authorHandle: { type: String, default: null },
    topic: { type: String, required: true, lowercase: true, trim: true },
    tags: { type: [String], default: [] },
    difficulty: {
      type: String,
      required: true,
      enum: DIFFICULTIES,
      default: "intermediate",
    },
    meta: { type: Schema.Types.Mixed, required: true, default: {} },
    stats: { type: contentStatsSchema, default: () => ({}) },
    featured: { type: Boolean, default: false },
    reviewNote: { type: String, default: null, maxlength: 500 },
    publishedAt: { type: Date, default: null },
  },
  {
    collection: "contents",
    timestamps: true,
  },
);

// Discovery, browse, and cursor pagination indexes
contentSchema.index({ status: 1, type: 1, publishedAt: -1, _id: -1 });
contentSchema.index({ status: 1, topic: 1, difficulty: 1, publishedAt: -1 });
contentSchema.index({ status: 1, tags: 1, publishedAt: -1 });
contentSchema.index({ status: 1, featured: 1, publishedAt: -1 });
contentSchema.index({ authorId: 1, status: 1, updatedAt: -1 });
contentSchema.index(
  { status: 1, "meta.pricingTier": 1, "meta.format": 1 },
  { sparse: true },
);
contentSchema.index(
  {
    title: "text",
    summary: "text",
    tags: "text",
    "meta.toolName": "text",
  },
  {
    weights: {
      title: 10,
      "meta.toolName": 8,
      tags: 6,
      summary: 4,
    },
    name: "contents_search_text",
  },
);

export const ContentModel: Model<ContentDocument> =
  mongoose.models["Content"] ??
  mongoose.model<ContentDocument>("Content", contentSchema);
