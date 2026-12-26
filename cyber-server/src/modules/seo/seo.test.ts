import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import type { ContentRecord, ContentStore } from "../posts/repository.js";
import { renderArticleMetaTags } from "./routes.js";

function makeRecord(overrides: Partial<ContentRecord>): ContentRecord {
  const now = new Date("2026-12-26T10:00:00.000Z");
  return {
    id: "1",
    type: "blog",
    status: "published",
    slug: "ebpf-bounds-bug",
    title: "eBPF Bounds Bug",
    summary: "Root cause notes.",
    bodyMarkdown: "Body text.",
    coverImageUrl: null,
    readTimeMinutes: 5,
    authorId: "u1",
    authorName: "Alice",
    authorHandle: "alice",
    topic: "offensive",
    tags: ["ebpf"],
    difficulty: "advanced",
    meta: {},
    stats: { views: 0, bookmarks: 0, reactions: 0, comments: 0 },
    featured: false,
    reviewNote: null,
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Module 8.1 — SEO, Sitemap & Meta Escaping", () => {
  it("serves XML sitemap using pinned clientOrigin (ignores spoofed Host header)", async () => {
    const store: ContentStore = {
      async create() { throw new Error("unused"); },
      async findById() { return null; },
      async findBySlug() { return null; },
      async listByAuthor() { return []; },
      async listByStatus(status) {
        return status === "published"
          ? [makeRecord({ slug: "safe-post-1" })]
          : [];
      },
      async updateById() { return null; },
      async deleteById() { return false; },
    };

    const app = createApp({
      clientOrigin: "https://cyberlog.sec",
      contentStore: store,
      isDbReady: () => true,
    });

    const res = await request(app)
      .get("/sitemap.xml")
      .set("Host", "evil.attacker.tld");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/xml");
    expect(res.text).toContain("https://cyberlog.sec/posts/safe-post-1");
    expect(res.text).not.toContain("evil.attacker.tld");
  });

  it("escapes HTML/XML characters and blocks unsafe og:image URLs", () => {
    const tags = renderArticleMetaTags({
      title: 'Test <script>"alert"</script>',
      description: "A & B",
      url: "https://cyberlog.sec/posts/test",
      imageUrl: "javascript:alert(1)",
    });

    expect(tags).not.toContain("<script>");
    expect(tags).toContain("&lt;script&gt;");
    expect(tags).toContain("&amp;");
    expect(tags).not.toContain("javascript:");
  });
});
