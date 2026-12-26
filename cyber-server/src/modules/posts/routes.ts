import { Router } from "express";
import { z } from "zod";
import type { Auth } from "../../config/auth.js";
import {
  createAuthGuards,
  requireVerifiedEmail,
} from "../../middleware/auth.js";
import { parseOrThrow } from "../../middleware/validate.js";
import { CONTENT_STATUSES } from "./model.js";
import { toContentDto, type ContentStore } from "./repository.js";
import { createContentSchema, updateContentSchema } from "./schema.js";
import { createPostsService } from "./service.js";

const myContentQuerySchema = z.object({
  status: z.enum(CONTENT_STATUSES).optional(),
});

const idParamSchema = z.object({
  id: z.string().trim().min(1),
});

const slugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Invalid content slug"),
});

export function createPostsRouter(
  contentStore: ContentStore,
  auth?: Auth,
): Router {
  const router = Router();
  const service = createPostsService(contentStore);
  const guards = auth ? createAuthGuards(auth) : null;

  if (guards) {
    router.get("/me/content", guards.requireAuth, async (req, res, next) => {
      try {
        const { status } = parseOrThrow(
          myContentQuerySchema,
          req.query,
          "Invalid query parameters",
        );
        const items = await service.listMine(req.authUser!, status);
        res.status(200).json({ items: items.map(toContentDto) });
      } catch (err) {
        next(err);
      }
    });

    router.post("/content", guards.requireAuth, async (req, res, next) => {
      try {
        const input = parseOrThrow(
          createContentSchema,
          req.body,
          "Invalid content payload",
        );
        const created = await service.createDraft(req.authUser!, input);
        res.status(201).json({ item: toContentDto(created) });
      } catch (err) {
        next(err);
      }
    });

    router.patch("/content/:id", guards.requireAuth, async (req, res, next) => {
      try {
        const { id } = parseOrThrow(idParamSchema, req.params);
        const patch = parseOrThrow(
          updateContentSchema,
          req.body,
          "Invalid content update payload",
        );
        const updated = await service.updateContent(req.authUser!, id, patch);
        res.status(200).json({ item: toContentDto(updated) });
      } catch (err) {
        next(err);
      }
    });

    router.post(
      "/content/:id/publish",
      guards.requireAuth,
      requireVerifiedEmail,
      async (req, res, next) => {
        try {
          const { id } = parseOrThrow(idParamSchema, req.params);
          const published = await service.publishContent(req.authUser!, id);
          res.status(200).json({ item: toContentDto(published) });
        } catch (err) {
          next(err);
        }
      },
    );

    router.post(
      "/content/:id/unpublish",
      guards.requireAuth,
      async (req, res, next) => {
        try {
          const { id } = parseOrThrow(idParamSchema, req.params);
          const draft = await service.unpublishContent(req.authUser!, id);
          res.status(200).json({ item: toContentDto(draft) });
        } catch (err) {
          next(err);
        }
      },
    );

    router.delete(
      "/content/:id",
      guards.requireAuth,
      async (req, res, next) => {
        try {
          const { id } = parseOrThrow(idParamSchema, req.params);
          await service.deleteContent(req.authUser!, id);
          res.status(204).end();
        } catch (err) {
          next(err);
        }
      },
    );
  }

  router.get(
    "/content/:slug",
    ...(guards ? [guards.optionalAuth] : []),
    async (req, res, next) => {
      try {
        const { slug } = parseOrThrow(
          slugParamSchema,
          req.params,
          "Invalid content slug",
        );
        const item = await service.getBySlugForViewer(slug, req.authUser);
        res.status(200).json({ item: toContentDto(item) });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
