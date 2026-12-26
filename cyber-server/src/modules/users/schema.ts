import { z } from "zod";
import { isSafeHttpUrl, normalizeHandle } from "../../shared/sanitize.js";

export const RESERVED_HANDLES = new Set([
  "admin",
  "administrator",
  "api",
  "auth",
  "cyberlog",
  "dashboard",
  "explore",
  "login",
  "logout",
  "me",
  "mod",
  "moderator",
  "moderation",
  "register",
  "root",
  "settings",
  "signup",
  "system",
  "write",
]);

const safeUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL is too long")
  .refine(isSafeHttpUrl, "URL must start with http:// or https://");

export const handleSchema = z
  .string()
  .transform(normalizeHandle)
  .pipe(
    z
      .string()
      .regex(
        /^[a-z0-9][a-z0-9_-]{2,29}$/,
        "Handle must be 3–30 chars (lowercase letters, numbers, _ or -)",
      )
      .refine((h) => !RESERVED_HANDLES.has(h), "This handle is reserved"),
  );

export const handleParamSchema = z.object({
  handle: z
    .string()
    .transform(normalizeHandle)
    .pipe(z.string().regex(/^[a-z0-9][a-z0-9_-]{2,29}$/, "Invalid handle")),
});

export const profileLinksSchema = z
  .object({
    github: safeUrlSchema.optional(),
    website: safeUrlSchema.optional(),
    x: safeUrlSchema.optional(),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Display name must be at least 2 characters")
      .max(60, "Display name must be at most 60 characters")
      .optional(),
    handle: handleSchema.optional(),
    bio: z
      .string()
      .trim()
      .max(300, "Bio must be at most 300 characters")
      .optional(),
    specialties: z
      .array(
        z
          .string()
          .trim()
          .min(1, "Specialty cannot be empty")
          .max(32, "Each specialty must be at most 32 characters"),
      )
      .max(6, "You can list up to 6 specialties")
      .optional(),
    links: profileLinksSchema.optional(),
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ProfileLinks = z.infer<typeof profileLinksSchema>;
