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
