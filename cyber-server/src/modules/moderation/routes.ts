import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import type { Auth } from "../../config/auth.js";
import { createAuthGuards, requireRole } from "../../middleware/auth.js";
import { createApiRateLimiter } from "../../middleware/rateLimit.js";
import { parseOrThrow } from "../../middleware/validate.js";
import { AppError } from "../../shared/errors.js";
import { toContentDto, type ContentStore } from "../posts/repository.js";
import {
  AuditLogModel,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  ReportModel,
  type AuditAction,
  type AuditTargetType,
  type ReportDocument,
  type ReportReason,
  type ReportStatus,
  type ReportTargetType,
} from "./model.js";

export interface AuditLogEntryInput {
  actorId: string;
  actorRole: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  note: string | null;
  metadata?: Record<string, unknown>;
}

export interface AuditLogStore {
  append(entry: AuditLogEntryInput): Promise<void>;
}

export interface ReportRecord {
  id: string;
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
}

export interface ReportStore {
  findOpenDuplicate(
    reporterId: string,
    targetType: ReportTargetType,
    targetId: string,
  ): Promise<ReportRecord | null>;
  create(input: {
    reporterId: string;
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details: string | null;
  }): Promise<ReportRecord>;
  findById(id: string): Promise<ReportRecord | null>;
  list(status?: ReportStatus, limit?: number): Promise<ReportRecord[]>;
  resolve(
    id: string,
    data: {
      status: "resolved" | "dismissed";
      resolvedBy: string;
      resolutionNote: string | null;
    },
  ): Promise<ReportRecord | null>;
}

function toReportDto(r: ReportRecord) {
  return {
    id: r.id,
    reporterId: r.reporterId,
    targetType: r.targetType,
    targetId: r.targetId,
    reason: r.reason,
    details: r.details,
    status: r.status,
    resolvedBy: r.resolvedBy,
    resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
    resolutionNote: r.resolutionNote,
    createdAt: r.createdAt.toISOString(),
  };
}

function mapReportDoc(
  doc: ReportDocument & { _id: mongoose.Types.ObjectId },
): ReportRecord {
  return {
    id: doc._id.toString(),
    reporterId: doc.reporterId,
    targetType: doc.targetType,
    targetId: doc.targetId,
    reason: doc.reason,
    details: doc.details ?? null,
    status: doc.status,
    resolvedBy: doc.resolvedBy ?? null,
    resolvedAt: doc.resolvedAt ?? null,
    resolutionNote: doc.resolutionNote ?? null,
    createdAt: doc.createdAt,
  };
}

export function createMongoAuditLogStore(): AuditLogStore {
  return {
    async append(entry) {
      await AuditLogModel.create({
        schemaVersion: 1,
        ...entry,
        metadata: entry.metadata ?? {},
      });
    },
  };
}

export function createMongoReportStore(): ReportStore {
  return {
    async findOpenDuplicate(reporterId, targetType, targetId) {
      const doc = await ReportModel.findOne({
        reporterId,
        targetType,
        targetId,
        status: "open",
      }).lean();
      return doc
        ? mapReportDoc(doc as ReportDocument & { _id: mongoose.Types.ObjectId })
        : null;
    },

    async create(input) {
      const created = await ReportModel.create({
        schemaVersion: 1,
        ...input,
        status: "open",
      });
      return mapReportDoc(
        created.toObject() as ReportDocument & { _id: mongoose.Types.ObjectId },
      );
    },

    async findById(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ReportModel.findById(id).lean();
      return doc
        ? mapReportDoc(doc as ReportDocument & { _id: mongoose.Types.ObjectId })
        : null;
    },

    async list(status, limit = 50) {
      const filter = status ? { status } : {};
      const docs = await ReportModel.find(filter)
        .sort({ createdAt: 1, _id: 1 })
        .limit(Math.min(Math.max(1, limit), 100))
        .lean();
      return docs.map((doc) =>
        mapReportDoc(doc as ReportDocument & { _id: mongoose.Types.ObjectId }),
      );
    },

    async resolve(id, data) {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await ReportModel.findByIdAndUpdate(
        id,
        {
          $set: {
            status: data.status,
            resolvedBy: data.resolvedBy,
            resolvedAt: new Date(),
            resolutionNote: data.resolutionNote,
          },
        },
        { returnDocument: "after" },
      ).lean();
      return updated
        ? mapReportDoc(
            updated as ReportDocument & { _id: mongoose.Types.ObjectId },
          )
        : null;
    },
  };
}

const idParamSchema = z.object({
  id: z.string().trim().min(1),
});

const decisionBodySchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

const createReportSchema = z
  .object({
    targetType: z.enum(REPORT_TARGET_TYPES),
    targetId: z.string().trim().min(1).max(120),
    reason: z.enum(REPORT_REASONS),
    details: z.string().trim().max(500).optional(),
  })
  .strict();

const listReportsQuerySchema = z.object({
  status: z.enum(REPORT_STATUSES).optional(),
});

const resolveReportSchema = z
  .object({
    action: z.enum(["resolve", "dismiss"]),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export function createModerationRouter(
  contentStore: ContentStore,
  auditLogStore: AuditLogStore,
  auth: Auth,
  reportStore?: ReportStore,
): Router {
  const router = Router();
  const { requireAuth } = createAuthGuards(auth);
  const staffOnly = [requireAuth, requireRole("moderator", "admin")];
  const reportLimiter = createApiRateLimiter(15);

  router.get("/moderation/queue", ...staffOnly, async (_req, res, next) => {
    try {
      const items = await contentStore.listByStatus("pending_review", 50);
      res.status(200).json({ items: items.map(toContentDto) });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/moderation/content/:id/decision",
    ...staffOnly,
    async (req, res, next) => {
      try {
        const { id } = parseOrThrow(idParamSchema, req.params);
        const { decision, note } = parseOrThrow(
          decisionBodySchema,
          req.body,
          "Invalid moderation decision payload",
        );

        const existing = await contentStore.findById(id);
        if (!existing) {
          next(new AppError(404, "CONTENT_NOT_FOUND", "Content not found"));
          return;
        }

        if (existing.status !== "pending_review") {
          next(
            new AppError(
              409,
              "INVALID_STATE",
              "Only pending_review items can be approved or rejected",
            ),
          );
          return;
        }

        const actor = req.authUser!;
        const isApprove = decision === "approve";
        const updated = await contentStore.updateById(id, {
          status: isApprove ? "published" : "draft",
          reviewNote: isApprove
            ? (note ?? null)
            : (note ?? "Changes requested by moderator"),
          ...(isApprove && !existing.publishedAt
            ? { publishedAt: new Date() }
            : {}),
        });

        if (!updated) {
          next(new AppError(404, "CONTENT_NOT_FOUND", "Content not found"));
          return;
        }

        await auditLogStore.append({
          actorId: actor.id,
          actorRole: actor.role,
          action: isApprove ? "CONTENT_APPROVED" : "CONTENT_REJECTED",
          targetType: "content",
          targetId: id,
          note: note ?? null,
          metadata: { type: existing.type, slug: existing.slug },
        });

        res.status(200).json({ item: toContentDto(updated) });
      } catch (err) {
        next(err);
      }
    },
  );

  if (reportStore) {
    router.post(
      "/reports",
      reportLimiter,
      requireAuth,
      async (req, res, next) => {
        try {
          const input = parseOrThrow(
            createReportSchema,
            req.body,
            "Invalid report payload",
          );
          const reporterId = req.authUser!.id;

          const duplicate = await reportStore.findOpenDuplicate(
            reporterId,
            input.targetType,
            input.targetId,
          );
          if (duplicate) {
            next(
              new AppError(
                409,
                "DUPLICATE_REPORT",
                "You already have an open report for this item",
              ),
            );
            return;
          }

          const created = await reportStore.create({
            reporterId,
            targetType: input.targetType,
            targetId: input.targetId,
            reason: input.reason,
            details: input.details ?? null,
          });

          res.status(201).json({ report: toReportDto(created) });
        } catch (err) {
          next(err);
        }
      },
    );

    router.get("/moderation/reports", ...staffOnly, async (req, res, next) => {
      try {
        const { status } = parseOrThrow(listReportsQuerySchema, req.query);
        const reports = await reportStore.list(status, 50);
        res.status(200).json({ reports: reports.map(toReportDto) });
      } catch (err) {
        next(err);
      }
    });

    router.post(
      "/moderation/reports/:id/resolve",
      ...staffOnly,
      async (req, res, next) => {
        try {
          const { id } = parseOrThrow(idParamSchema, req.params);
          const { action, note } = parseOrThrow(
            resolveReportSchema,
            req.body,
            "Invalid report resolution payload",
          );

          const existing = await reportStore.findById(id);
          if (!existing) {
            next(new AppError(404, "REPORT_NOT_FOUND", "Report not found"));
            return;
          }

          if (existing.status !== "open") {
            next(
              new AppError(
                409,
                "INVALID_STATE",
                "Only open reports can be resolved or dismissed",
              ),
            );
            return;
          }

          const actor = req.authUser!;
          const nextStatus = action === "resolve" ? "resolved" : "dismissed";
          const updated = await reportStore.resolve(id, {
            status: nextStatus,
            resolvedBy: actor.id,
            resolutionNote: note ?? null,
          });

          if (!updated) {
            next(new AppError(404, "REPORT_NOT_FOUND", "Report not found"));
            return;
          }

          await auditLogStore.append({
            actorId: actor.id,
            actorRole: actor.role,
            action: "REPORT_RESOLVED",
            targetType: "report",
            targetId: id,
            note: note ?? null,
            metadata: {
              resolution: nextStatus,
              originalTargetType: existing.targetType,
              originalTargetId: existing.targetId,
            },
          });

          res.status(200).json({ report: toReportDto(updated) });
        } catch (err) {
          next(err);
        }
      },
    );
  }

  return router;
}
