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
