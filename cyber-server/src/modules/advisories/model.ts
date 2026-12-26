import mongoose, { Schema, type Model } from "mongoose";

export const ADVISORY_SEVERITIES = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
] as const;
export type AdvisorySeverity = (typeof ADVISORY_SEVERITIES)[number];

export const ADVISORY_STATUSES = [
  "ACTIVE EXPLOIT",
  "MITIGATED",
  "PATCHED",
] as const;
export type AdvisoryStatus = (typeof ADVISORY_STATUSES)[number];

export interface AdvisoryDocument {
  schemaVersion: number;
  cve: string;
  component: string;
  vector: string;
  cvss: number;
  severity: AdvisorySeverity;
  status: AdvisoryStatus;
  summary: string | null;
  linkedPostSlugs: string[];
  publishedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const advisorySchema = new Schema<AdvisoryDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    cve: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    component: { type: String, required: true, trim: true, maxlength: 120 },
    vector: { type: String, required: true, trim: true, maxlength: 120 },
    cvss: { type: Number, required: true, min: 0, max: 10 },
    severity: { type: String, required: true, enum: ADVISORY_SEVERITIES },
    status: { type: String, required: true, enum: ADVISORY_STATUSES },
    summary: { type: String, default: null, maxlength: 400 },
    linkedPostSlugs: { type: [String], default: [] },
    publishedAt: { type: Date, required: true, default: () => new Date() },
  },
  {
    collection: "advisories",
    timestamps: true,
  },
);

advisorySchema.index({ publishedAt: -1, cvss: -1 });

export const AdvisoryModel: Model<AdvisoryDocument> =
  mongoose.models["Advisory"] ??
  mongoose.model<AdvisoryDocument>("Advisory", advisorySchema);
