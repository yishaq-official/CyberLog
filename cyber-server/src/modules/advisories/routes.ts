import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import type { Auth } from "../../config/auth.js";
import { createAuthGuards, requireRole } from "../../middleware/auth.js";
import { parseOrThrow } from "../../middleware/validate.js";
import { AppError } from "../../shared/errors.js";
import {
  ADVISORY_SEVERITIES,
  ADVISORY_STATUSES,
  AdvisoryModel,
  type AdvisoryDocument,
  type AdvisorySeverity,
  type AdvisoryStatus,
} from "./model.js";

export interface AdvisoryRecord {
  id: string;
  cve: string;
  component: string;
  vector: string;
  cvss: number;
  severity: AdvisorySeverity;
  status: AdvisoryStatus;
  summary: string | null;
  linkedPostSlugs: string[];
  publishedAt: Date;
}

export type CreateAdvisoryInput = Omit<AdvisoryRecord, "id">;
export type UpdateAdvisoryPatch = Partial<Omit<AdvisoryRecord, "id" | "cve">>;

export interface AdvisoryStore {
  list(limit: number): Promise<AdvisoryRecord[]>;
  create(input: CreateAdvisoryInput): Promise<AdvisoryRecord>;
  updateById(
    id: string,
    patch: UpdateAdvisoryPatch,
  ): Promise<AdvisoryRecord | null>;
  deleteById(id: string): Promise<boolean>;
}

function toAdvisoryDto(a: AdvisoryRecord) {
  return {
    id: a.id,
    cve: a.cve,
    component: a.component,
    vector: a.vector,
    cvss: a.cvss,
    severity: a.severity,
    status: a.status,
    summary: a.summary,
    linkedPostSlugs: a.linkedPostSlugs,
    publishedAt: a.publishedAt.toISOString(),
  };
}

function mapAdvisoryDoc(
  doc: AdvisoryDocument & { _id: mongoose.Types.ObjectId },
): AdvisoryRecord {
  return {
    id: doc._id.toString(),
    cve: doc.cve,
    component: doc.component,
    vector: doc.vector,
    cvss: doc.cvss,
    severity: doc.severity,
    status: doc.status,
    summary: doc.summary ?? null,
    linkedPostSlugs: [...doc.linkedPostSlugs],
    publishedAt: doc.publishedAt,
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  );
}

export function createMongoAdvisoryStore(): AdvisoryStore {
  return {
    async list(limit) {
      const docs = await AdvisoryModel.find({})
        .sort({ publishedAt: -1, cvss: -1 })
        .limit(limit)
        .lean();
      return docs.map((d) =>
        mapAdvisoryDoc(
          d as AdvisoryDocument & { _id: mongoose.Types.ObjectId },
        ),
      );
    },

    async create(input) {
      try {
        const created = await AdvisoryModel.create({
          schemaVersion: 1,
          ...input,
        });
        return mapAdvisoryDoc(
          created.toObject() as AdvisoryDocument & {
            _id: mongoose.Types.ObjectId;
          },
        );
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          throw new AppError(409, "CVE_EXISTS", "Advisory CVE already exists");
        }
        throw err;
      }
    },

    async updateById(id, patch) {
      if (!mongoose.isValidObjectId(id)) return null;
      const updated = await AdvisoryModel.findByIdAndUpdate(
        id,
        { $set: patch },
        { returnDocument: "after", runValidators: true },
      ).lean();
      return updated
        ? mapAdvisoryDoc(
            updated as AdvisoryDocument & { _id: mongoose.Types.ObjectId },
          )
        : null;
    },

    async deleteById(id) {
      if (!mongoose.isValidObjectId(id)) return false;
      const deleted = await AdvisoryModel.findByIdAndDelete(id).lean();
      return deleted !== null;
    },
  };
}

const listQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

const idParamSchema = z.object({ id: z.string().trim().min(1) });

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9-]+$/, "Invalid post slug");

const createAdvisorySchema = z
  .object({
    cve: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^CVE-\d{4}-\d{4,}$/, "Invalid CVE ID format"),
    component: z.string().trim().min(2).max(120),
    vector: z.string().trim().min(2).max(120),
    cvss: z.number().min(0).max(10),
    severity: z.enum(ADVISORY_SEVERITIES),
    status: z.enum(ADVISORY_STATUSES),
    summary: z.string().trim().max(400).nullable().optional(),
    linkedPostSlugs: z.array(slugSchema).max(5).default([]),
    publishedAt: z.iso.datetime().optional(),
  })
  .strict();

const updateAdvisorySchema = z
  .object({
    component: z.string().trim().min(2).max(120).optional(),
    vector: z.string().trim().min(2).max(120).optional(),
    cvss: z.number().min(0).max(10).optional(),
    severity: z.enum(ADVISORY_SEVERITIES).optional(),
    status: z.enum(ADVISORY_STATUSES).optional(),
    summary: z.string().trim().max(400).nullable().optional(),
    linkedPostSlugs: z.array(slugSchema).max(5).optional(),
  })
  .strict();

export function createAdvisoriesRouter(
  store: AdvisoryStore,
  auth?: Auth,
): Router {
  const router = Router();

  router.get("/advisories", async (req, res, next) => {
    try {
      const { limit } = parseOrThrow(listQuerySchema, req.query);
      const items = await store.list(limit);
      res.status(200).json({ advisories: items.map(toAdvisoryDto) });
    } catch (err) {
      next(err);
    }
  });

  if (auth) {
    const { requireAuth } = createAuthGuards(auth);
    const staffOnly = [requireAuth, requireRole("moderator", "admin")];

    router.post("/advisories", ...staffOnly, async (req, res, next) => {
      try {
        const input = parseOrThrow(
          createAdvisorySchema,
          req.body,
          "Invalid advisory payload",
        );
        const created = await store.create({
          cve: input.cve,
          component: input.component,
          vector: input.vector,
          cvss: input.cvss,
          severity: input.severity,
          status: input.status,
          summary: input.summary ?? null,
          linkedPostSlugs: input.linkedPostSlugs,
          publishedAt: input.publishedAt
            ? new Date(input.publishedAt)
            : new Date(),
        });
        res.status(201).json({ advisory: toAdvisoryDto(created) });
      } catch (err) {
        next(err);
      }
    });

    router.patch("/advisories/:id", ...staffOnly, async (req, res, next) => {
      try {
        const { id } = parseOrThrow(idParamSchema, req.params);
        const raw = parseOrThrow(
          updateAdvisorySchema,
          req.body,
          "Invalid advisory update payload",
        );
        const patch: UpdateAdvisoryPatch = {};
        if (raw.component !== undefined) patch.component = raw.component;
        if (raw.vector !== undefined) patch.vector = raw.vector;
        if (raw.cvss !== undefined) patch.cvss = raw.cvss;
        if (raw.severity !== undefined) patch.severity = raw.severity;
        if (raw.status !== undefined) patch.status = raw.status;
        if (raw.summary !== undefined) patch.summary = raw.summary;
        if (raw.linkedPostSlugs !== undefined) {
          patch.linkedPostSlugs = raw.linkedPostSlugs;
        }
        const updated = await store.updateById(id, patch);
        if (!updated) {
          next(new AppError(404, "ADVISORY_NOT_FOUND", "Advisory not found"));
          return;
        }
        res.status(200).json({ advisory: toAdvisoryDto(updated) });
      } catch (err) {
        next(err);
      }
    });

    router.delete("/advisories/:id", ...staffOnly, async (req, res, next) => {
      try {
        const { id } = parseOrThrow(idParamSchema, req.params);
        const deleted = await store.deleteById(id);
        if (!deleted) {
          next(new AppError(404, "ADVISORY_NOT_FOUND", "Advisory not found"));
          return;
        }
        res.status(204).end();
      } catch (err) {
        next(err);
      }
    });
  }

  return router;
}
