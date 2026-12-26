import { z } from "zod";
import { normalizeTags } from "../../shared/sanitize.js";
import { CONTENT_TYPES, DIFFICULTIES } from "../posts/model.js";
import {
  COURSE_FORMATS,
  PRICING_TIERS,
  RECOMMENDATION_KINDS,
  TOOL_LICENSES,
  TOOL_PHASES,
  TOOL_PLATFORMS,
} from "../posts/schema.js";

export const DISCOVERY_SORTS = [
  "latest",
  "popular",
  "most_bookmarked",
  "relevant",
] as const;
export type DiscoverySort = (typeof DISCOVERY_SORTS)[number];

const tagListSchema = z
  .string()
  .trim()
  .max(300)
  .transform((raw) =>
    normalizeTags(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  )
  .refine(
    (tags) => tags.length <= 8,
    "You can filter by at most 8 tags at a time",
  )
  .refine(
    (tags) => tags.every((tag) => /^[a-z0-9._-]+$/.test(tag)),
    "Tags may only contain letters, numbers, ., _, or -",
  );

export const discoveryQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(100).optional(),
    type: z.enum(CONTENT_TYPES).optional(),
    topic: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9-]+$/, "Invalid topic slug")
      .optional(),
    tags: tagListSchema.optional(),
    tagsMode: z.enum(["any", "all"]).default("any"),
    difficulty: z.enum(DIFFICULTIES).optional(),
    featured: z.enum(["true", "false"]).optional(),
    pricingTier: z.enum(PRICING_TIERS).optional(),
    license: z.enum(TOOL_LICENSES).optional(),
    platform: z.enum(TOOL_PLATFORMS).optional(),
    phase: z.enum(TOOL_PHASES).optional(),
    format: z.enum(COURSE_FORMATS).optional(),
    resourceKind: z.enum(RECOMMENDATION_KINDS).optional(),
    sort: z.enum(DISCOVERY_SORTS).default("latest"),
    limit: z.coerce.number().int().min(1).max(50).default(12),
    cursor: z.string().trim().min(1).max(256).optional(),
  })
  .strict();

export type DiscoveryQuery = z.infer<typeof discoveryQuerySchema>;
