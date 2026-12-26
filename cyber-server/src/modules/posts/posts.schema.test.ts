import { describe, expect, it } from "vitest";
import {
  estimateReadTimeMinutes,
  generateUniqueSlug,
  slugify,
} from "../../shared/sanitize.js";
import { createContentSchema } from "./schema.js";

const validBase = {
  title: "Breaking Down Linux eBPF Verifier Bounds",
  summary:
    "A concise walkthrough of how scalar range drift can bypass kernel bounds checks and how to harden nodes.",
  bodyMarkdown:
    "This technical guide traces register range tracking across ALU32 operations and outlines concrete sysctl hardening steps.",
  topic: "offensive",
  tags: ["#eBPF", "Kernel", "ebpf", "LPE"],
  difficulty: "advanced" as const,
};

describe("Module 3.2 — Content Schemas & Slug Helpers", () => {
  it("accepts valid blog payload and normalizes/deduplicates tags", () => {
    const parsed = createContentSchema.parse({
      type: "blog",
      ...validBase,
      meta: { cveIds: ["cve-2026-4108"] },
    });

    expect(parsed.type).toBe("blog");
    expect(parsed.tags).toEqual(["ebpf", "kernel", "lpe"]);
    if (parsed.type === "blog") {
      expect(parsed.meta.cveIds).toEqual(["CVE-2026-4108"]);
    }
  });

  it("accepts valid tool, course, and recommendation payloads", () => {
    const tool = createContentSchema.parse({
      type: "tool",
      ...validBase,
      meta: {
        toolName: "BloodHound CE",
        license: "open-source",
        pricingTier: "free",
        platforms: ["linux", "cross-platform"],
        phase: "recon",
        repoUrl: "https://github.com/SpecterOps/BloodHound",
      },
    });
    expect(tool.type).toBe("tool");

    const course = createContentSchema.parse({
      type: "course",
      ...validBase,
      meta: {
        provider: "PortSwigger Academy",
        format: "lab",
        pricingTier: "free",
        durationHours: 40,
        externalUrl: "https://portswigger.net/web-security",
      },
    });
    expect(course.type).toBe("course");

    const rec = createContentSchema.parse({
      type: "recommendation",
      ...validBase,
      meta: {
        resourceKind: "book",
        creator: "Dennis Andriesse",
        pricingTier: "paid",
        externalUrl: "https://nostarch.com/binaryanalysis",
      },
    });
    expect(rec.type).toBe("recommendation");
  });

  it("rejects course/recommendation without safe externalUrl and rejects mass assignment", () => {
    const missingUrl = createContentSchema.safeParse({
      type: "course",
      ...validBase,
      meta: {
        provider: "HTB Academy",
        format: "interactive",
        pricingTier: "freemium",
      },
    });
    expect(missingUrl.success).toBe(false);

    const jsUrl = createContentSchema.safeParse({
      type: "recommendation",
      ...validBase,
      meta: {
        resourceKind: "cheatsheet",
        pricingTier: "free",
        externalUrl: "javascript:alert(1)",
      },
    });
    expect(jsUrl.success).toBe(false);

    const injected = createContentSchema.safeParse({
      type: "blog",
      ...validBase,
      authorId: "spoofed",
      status: "published",
      featured: true,
    });
    expect(injected.success).toBe(false);
  });

  it("generates safe collision-resistant slugs and read-time estimates", () => {
    expect(slugify("eBPF Verifier: Root-Cause & Patch!")).toBe(
      "ebpf-verifier-root-cause-patch",
    );
    expect(slugify("!!!")).toBe("post");

    const s1 = generateUniqueSlug("Same Title");
    const s2 = generateUniqueSlug("Same Title");
    expect(s1).not.toBe(s2);
    expect(s1).toMatch(/^same-title-[a-f0-9]{6}$/);

    expect(estimateReadTimeMinutes("short note")).toBe(1);
    expect(estimateReadTimeMinutes("word ".repeat(500))).toBe(3);
  });
});
