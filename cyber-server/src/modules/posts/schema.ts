import { z } from "zod";
import { isSafeHttpUrl, normalizeTags } from "../../shared/sanitize.js";
import { DIFFICULTIES } from "./model.js";

export const PRICING_TIERS = ["free", "freemium", "paid"] as const;
export const TOOL_LICENSES = ["open-source", "free", "commercial"] as const;
export const TOOL_PLATFORMS = [
  "linux",
  "windows",
  "macos",
  "cross-platform",
  "web",
] as const;
export const TOOL_PHASES = [
  "recon",
  "exploitation",
  "reversing",
  "detection",
  "forensics",
  "cloud",
  "hardening",
] as const;
export const COURSE_FORMATS = ["video", "text", "lab", "interactive"] as const;
export const RECOMMENDATION_KINDS = [
  "book",
  "lab",
  "ctf",
  "channel",
  "podcast",
  "cheatsheet",
  "newsletter",
] as const;

const safeUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL is too long")
  .refine(isSafeHttpUrl, "URL must start with http:// or https://");

const cveSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^CVE-\d{4}-\d{4,}$/, "Invalid CVE ID format");

const tagsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, "Tag cannot be empty")
      .max(32, "Each tag must be at most 32 characters")
      .regex(/^[#a-zA-Z0-9._-]+$/, "Tags may only contain letters, numbers, ., _, or -"),
  )
  .max(8, "You can add up to 8 tags")
  .transform(normalizeTags)
  .refine((arr) => arr.length <= 8, "You can add up to 8 tags");

const baseFields = {
  title: z
    .string()
    .trim()
    .min(5, "Title must be at least 5 characters")
    .max(140, "Title must be at most 140 characters"),
  summary: z
    .string()
    .trim()
    .min(20, "Summary must be at least 20 characters")
    .max(360, "Summary must be at most 360 characters"),
  bodyMarkdown: z
    .string()
    .trim()
    .min(40, "Body content must be at least 40 characters")
    .max(100000, "Body content exceeds maximum length"),
  coverImageUrl: safeUrlSchema.nullable().optional(),
  topic: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Invalid topic slug"),
  tags: tagsSchema.default([]),
  difficulty: z.enum(DIFFICULTIES).default("intermediate"),
};

export const blogMetaSchema = z
  .object({
    cveIds: z.array(cveSchema).max(10).optional(),
  })
  .strict();

export const toolMetaSchema = z
  .object({
    toolName: z.string().trim().min(1).max(80),
    license: z.enum(TOOL_LICENSES),
    pricingTier: z.enum(PRICING_TIERS),
    platforms: z.array(z.enum(TOOL_PLATFORMS)).min(1).max(5),
    phase: z.enum(TOOL_PHASES),
    repoUrl: safeUrlSchema.optional(),
    docsUrl: safeUrlSchema.optional(),
  })
  .strict();

export const courseMetaSchema = z
  .object({
    provider: z.string().trim().min(1).max(80),
    format: z.enum(COURSE_FORMATS),
    pricingTier: z.enum(PRICING_TIERS),
    durationHours: z.number().positive().max(1000).optional(),
    certification: z.string().trim().max(80).optional(),
    externalUrl: safeUrlSchema,
  })
  .strict();

export const recommendationMetaSchema = z
  .object({
    resourceKind: z.enum(RECOMMENDATION_KINDS),
    creator: z.string().trim().max(80).optional(),
    pricingTier: z.enum(PRICING_TIERS),
    externalUrl: safeUrlSchema,
  })
  .strict();

export const createContentSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("blog"),
      ...baseFields,
      meta: blogMetaSchema.default({}),
    })
    .strict(),
  z
    .object({
      type: z.literal("tool"),
      ...baseFields,
      meta: toolMetaSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("course"),
      ...baseFields,
      meta: courseMetaSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("recommendation"),
      ...baseFields,
      meta: recommendationMetaSchema,
    })
    .strict(),
]);

export const updateContentSchema = z
  .object({
    title: baseFields.title.optional(),
    summary: baseFields.summary.optional(),
    bodyMarkdown: baseFields.bodyMarkdown.optional(),
    coverImageUrl: baseFields.coverImageUrl,
    topic: baseFields.topic.optional(),
    tags: tagsSchema.optional(),
    difficulty: z.enum(DIFFICULTIES).optional(),
    meta: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

export const metaSchemaByType = {
  blog: blogMetaSchema,
  tool: toolMetaSchema,
  course: courseMetaSchema,
  recommendation: recommendationMetaSchema,
} as const;

export type CreateContentInput = z.infer<typeof createContentSchema>;
export type UpdateContentInput = z.infer<typeof updateContentSchema>;
