import mongoose, { Schema, type Model } from "mongoose";

export const TOPIC_ICONS = [
  "crosshair",
  "cpu",
  "cloud",
  "shield",
  "lock",
  "globe",
] as const;

export type TopicIcon = (typeof TOPIC_ICONS)[number];

export interface TopicDocument {
  schemaVersion: number;
  slug: string;
  name: string;
  description: string;
  order: number;
  icon: TopicIcon;
  createdAt: Date;
  updatedAt: Date;
}

const topicSchema = new Schema<TopicDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, required: true, trim: true, maxlength: 240 },
    order: { type: Number, required: true, default: 0 },
    icon: { type: String, required: true, enum: TOPIC_ICONS },
  },
  {
    collection: "topics",
    timestamps: true,
  },
);

topicSchema.index({ order: 1, slug: 1 });

export const TopicModel: Model<TopicDocument> =
  mongoose.models["Topic"] ?? mongoose.model<TopicDocument>("Topic", topicSchema);
