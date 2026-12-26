import mongoose, { Schema, type Model } from "mongoose";

export const SUBSCRIBER_STATUSES = ["active", "unsubscribed"] as const;
export type SubscriberStatus = (typeof SUBSCRIBER_STATUSES)[number];

export interface NewsletterSubscriberDocument {
  schemaVersion: number;
  email: string;
  status: SubscriberStatus;
  unsubscribeTokenHash: string | null;
  subscribedAt: Date;
  unsubscribedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const subscriberSchema = new Schema<NewsletterSubscriberDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    status: {
      type: String,
      required: true,
      enum: SUBSCRIBER_STATUSES,
      default: "active",
    },
    unsubscribeTokenHash: { type: String, default: null, index: true },
    subscribedAt: { type: Date, required: true, default: () => new Date() },
    unsubscribedAt: { type: Date, default: null },
  },
  {
    collection: "newsletter_subscribers",
    timestamps: true,
  },
);

export const NewsletterSubscriberModel: Model<NewsletterSubscriberDocument> =
  mongoose.models["NewsletterSubscriber"] ??
  mongoose.model<NewsletterSubscriberDocument>(
    "NewsletterSubscriber",
    subscriberSchema,
  );
