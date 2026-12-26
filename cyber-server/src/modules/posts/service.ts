import { parseOrThrow } from "../../middleware/validate.js";
import { AppError } from "../../shared/errors.js";
import {
  estimateReadTimeMinutes,
  generateUniqueSlug,
} from "../../shared/sanitize.js";
import type { AuthenticatedUser } from "../../types/express.js";
import type { ContentStatus, ContentType } from "./model.js";
import type {
  ContentRecord,
  ContentStore,
  UpdateContentRecordPatch,
} from "./repository.js";
import {
  metaSchemaByType,
  type CreateContentInput,
  type UpdateContentInput,
} from "./schema.js";

const REVIEW_REQUIRED_TYPES = new Set<ContentType>([
  "course",
  "recommendation",
]);

function isStaff(user: AuthenticatedUser): boolean {
  return user.role === "moderator" || user.role === "admin";
}

function assertCanManage(
  user: AuthenticatedUser,
  record: ContentRecord,
): void {
  if (record.authorId !== user.id && !isStaff(user)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission to modify this content",
    );
  }
}

export function createPostsService(store: ContentStore) {
  return {
    async createDraft(
      user: AuthenticatedUser,
      input: CreateContentInput,
    ): Promise<ContentRecord> {
      return store.create({
        type: input.type,
        status: "draft",
        slug: generateUniqueSlug(input.title),
        title: input.title,
        summary: input.summary,
        bodyMarkdown: input.bodyMarkdown,
        coverImageUrl: input.coverImageUrl ?? null,
        readTimeMinutes: estimateReadTimeMinutes(input.bodyMarkdown),
        authorId: user.id,
        authorName: user.name,
        authorHandle: user.handle,
        topic: input.topic,
        tags: input.tags,
        difficulty: input.difficulty,
        meta: input.meta as Record<string, unknown>,
        stats: { views: 0, bookmarks: 0, reactions: 0, comments: 0 },
        featured: false,
        reviewNote: null,
        publishedAt: null,
      });
    },

    async getBySlugForViewer(
      slug: string,
      viewer?: AuthenticatedUser,
    ): Promise<ContentRecord> {
      const record = await store.findBySlug(slug);
      if (!record) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }

      if (record.status === "published") {
        return record;
      }

      // Return 404 (not 403) to avoid disclosing private draft existence
      if (!viewer || (record.authorId !== viewer.id && !isStaff(viewer))) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }

      return record;
    },

    async listMine(
      user: AuthenticatedUser,
      status?: ContentStatus,
    ): Promise<ContentRecord[]> {
      return store.listByAuthor(user.id, status);
    },

    async updateContent(
      user: AuthenticatedUser,
      id: string,
      input: UpdateContentInput,
    ): Promise<ContentRecord> {
      const existing = await store.findById(id);
      if (!existing) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }

      assertCanManage(user, existing);

      const patch: UpdateContentRecordPatch = {};
      if (input.title !== undefined) patch.title = input.title;
      if (input.summary !== undefined) patch.summary = input.summary;
      if (input.bodyMarkdown !== undefined) {
        patch.bodyMarkdown = input.bodyMarkdown;
        patch.readTimeMinutes = estimateReadTimeMinutes(input.bodyMarkdown);
      }
      if (input.coverImageUrl !== undefined) {
        patch.coverImageUrl = input.coverImageUrl;
      }
      if (input.topic !== undefined) patch.topic = input.topic;
      if (input.tags !== undefined) patch.tags = input.tags;
      if (input.difficulty !== undefined) patch.difficulty = input.difficulty;
      if (input.meta !== undefined) {
        const metaSchema = metaSchemaByType[existing.type];
        patch.meta = parseOrThrow(
          metaSchema,
          input.meta,
          `Invalid metadata for content type "${existing.type}"`,
        ) as Record<string, unknown>;
      }

      // Editing an already-published curated resource as a non-staff author
      // routes it back to review so external URLs cannot be swapped post-approval.
      if (
        existing.status === "published" &&
        REVIEW_REQUIRED_TYPES.has(existing.type) &&
        !isStaff(user)
      ) {
        patch.status = "pending_review";
      }

      const updated = await store.updateById(id, patch);
      if (!updated) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }
      return updated;
    },

    async publishContent(
      user: AuthenticatedUser,
      id: string,
    ): Promise<ContentRecord> {
      const existing = await store.findById(id);
      if (!existing) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }

      assertCanManage(user, existing);

      if (existing.status === "archived") {
        throw new AppError(
          409,
          "INVALID_STATE",
          "Archived content cannot be published directly",
        );
      }

      const needsReview =
        REVIEW_REQUIRED_TYPES.has(existing.type) && !isStaff(user);

      const nextStatus: ContentStatus = needsReview
        ? "pending_review"
        : "published";

      const patch: UpdateContentRecordPatch = {
        status: nextStatus,
        reviewNote: null,
        ...(nextStatus === "published" && !existing.publishedAt
          ? { publishedAt: new Date() }
          : {}),
      };

      const updated = await store.updateById(id, patch);
      if (!updated) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }
      return updated;
    },

    async unpublishContent(
      user: AuthenticatedUser,
      id: string,
    ): Promise<ContentRecord> {
      const existing = await store.findById(id);
      if (!existing) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }

      assertCanManage(user, existing);

      const updated = await store.updateById(id, { status: "draft" });
      if (!updated) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }
      return updated;
    },

    async deleteContent(user: AuthenticatedUser, id: string): Promise<void> {
      const existing = await store.findById(id);
      if (!existing) {
        throw new AppError(404, "CONTENT_NOT_FOUND", "Content not found");
      }

      assertCanManage(user, existing);
      await store.deleteById(id);
    },
  };
}
