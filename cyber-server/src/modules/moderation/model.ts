import mongoose, { Schema, type Model } from "mongoose";

export const AUDIT_ACTIONS = [
  "CONTENT_APPROVED",
  "CONTENT_REJECTED",
  "CONTENT_ARCHIVED",
  "REPORT_RESOLVED",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_TARGETS = [
  "content",
  "comment",
  "report",
  "user",
] as const;
export type AuditTargetType = (typeof AUDIT_TARGETS)[number];

export interface AuditLogDocument {
  schemaVersion: number;
  actorId: string;
  actorRole: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  note: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    actorId: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, enum: AUDIT_ACTIONS },
    targetType: { type: String, required: true, enum: AUDIT_TARGETS },
    targetId: { type: String, required: true },
    note: { type: String, default: null, maxlength: 500 },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    collection: "audit_logs",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });

export const AuditLogModel: Model<AuditLogDocument> =
  mongoose.models["AuditLog"] ??
  mongoose.model<AuditLogDocument>("AuditLog", auditLogSchema);

export const REPORT_TARGET_TYPES = ["content", "comment", "user"] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASONS = [
  "spam",
  "malware_or_phishing",
  "harassment",
  "plagiarism",
  "misleading",
  "other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface ReportDocument {
  schemaVersion: number;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  resolvedBy: string | null;
  resolvedAt: Date | null;
  resolutionNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<ReportDocument>(
  {
    schemaVersion: { type: Number, required: true, default: 1 },
    reporterId: { type: String, required: true },
    targetType: { type: String, required: true, enum: REPORT_TARGET_TYPES },
    targetId: { type: String, required: true },
    reason: { type: String, required: true, enum: REPORT_REASONS },
    details: { type: String, default: null, maxlength: 500 },
    status: {
      type: String,
      required: true,
      enum: REPORT_STATUSES,
      default: "open",
    },
    resolvedBy: { type: String, default: null },
    resolvedAt: { type: Date, default: null },
    resolutionNote: { type: String, default: null, maxlength: 500 },
  },
  {
    collection: "reports",
    timestamps: true,
  },
);

reportSchema.index({ status: 1, createdAt: 1 });
reportSchema.index({ reporterId: 1, targetType: 1, targetId: 1, status: 1 });

export const ReportModel: Model<ReportDocument> =
  mongoose.models["Report"] ??
  mongoose.model<ReportDocument>("Report", reportSchema);
