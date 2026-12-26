import mongoose, { Schema, type Model } from "mongoose";

export interface BookmarkDocument {
  schemaVersion: number;
  userId: string;
  contentId: string;
  createdAt: Date;
}

const bookmarkSchema = new Schema<BookmarkDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    userId: { type: String, required: true },
    contentId: { type: String, required: true },
  },
  {
    collection: "bookmarks",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

bookmarkSchema.index({ userId: 1, contentId: 1 }, { unique: true });
bookmarkSchema.index({ userId: 1, createdAt: -1 });

export const BookmarkModel: Model<BookmarkDocument> =
  mongoose.models["Bookmark"] ??
  mongoose.model<BookmarkDocument>("Bookmark", bookmarkSchema);

export const REACTION_KINDS = ["upvote", "insightful"] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

export interface ReactionDocument {
  schemaVersion: number;
  userId: string;
  contentId: string;
  kind: ReactionKind;
  createdAt: Date;
}

const reactionSchema = new Schema<ReactionDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    userId: { type: String, required: true },
    contentId: { type: String, required: true },
    kind: { type: String, required: true, enum: REACTION_KINDS },
  },
  {
    collection: "reactions",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

reactionSchema.index({ userId: 1, contentId: 1, kind: 1 }, { unique: true });
reactionSchema.index({ contentId: 1, kind: 1 });

export const ReactionModel: Model<ReactionDocument> =
  mongoose.models["Reaction"] ??
  mongoose.model<ReactionDocument>("Reaction", reactionSchema);

export interface CommentDocument {
  schemaVersion: number;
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

const commentSchema = new Schema<CommentDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    contentId: { type: String, required: true },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true, trim: true },
    authorHandle: { type: String, default: null },
    parentId: { type: String, default: null },
    depth: { type: Number, required: true, min: 0, max: 2, default: 0 },
    body: { type: String, maxlength: 2000, default: "" },
    isDeleted: { type: Boolean, default: false },
  },
  {
    collection: "comments",
    timestamps: true,
  },
);

commentSchema.index({ contentId: 1, createdAt: 1, _id: 1 });

export const CommentModel: Model<CommentDocument> =
  mongoose.models["Comment"] ??
  mongoose.model<CommentDocument>("Comment", commentSchema);
