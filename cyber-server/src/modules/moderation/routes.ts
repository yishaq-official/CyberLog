import { Router } from "express";
import { z } from "zod";
import type { Auth } from "../../config/auth.js";
import { createAuthGuards, requireRole } from "../../middleware/auth.js";
import { parseOrThrow } from "../../middleware/validate.js";
import { AppError } from "../../shared/errors.js";
import { toContentDto, type ContentStore } from "../posts/repository.js";
import {
  AuditLogModel,
  type AuditAction,
  type AuditTargetType,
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

const idParamSchema = z.object({
  id: z.string().trim().min(1),
});

const decisionBodySchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export function createModerationRouter(
  contentStore: ContentStore,
  auditLogStore: AuditLogStore,
  auth: Auth,
): Router {
  const router = Router();
  const { requireAuth } = createAuthGuards(auth);
  const staffOnly = [requireAuth, requireRole("moderator", "admin")];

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

  return router;
}
