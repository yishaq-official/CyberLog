import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { encodeCursor } from "../../shared/pagination.js";
import { ContentModel } from "../posts/model.js";
import { createPostsRouter } from "../posts/routes.js";
import type { ContentStore } from "../posts/repository.js";
import { buildDiscoveryQuery } from "./queryBuilder.js";
import type { ContentCardDto, DiscoveryStore } from "./routes.js";
import { discoveryQuerySchema } from "./schema.js";

function makeCard(
  id: string,
  publishedAt: string,
  overrides: Partial<ContentCardDto> = {},
): ContentCardDto {
  return {
    id,
    type: "blog",
    status: "published",
    slug: `post-${id}`,
    title: `Post ${id}`,
    summary: "Summary text for discovery pagination testing.",
    coverImageUrl: null,
    readTimeMinutes: 4,
    author: { id: "u1", name: "Alice", handle: "alice" },
    topic: "offensive",
    tags: ["ebpf", "linux"],
    difficulty: "intermediate",
    meta: {},
    stats: { views: 10, bookmarks: 2, reactions: 1, comments: 0 },
    featured: false,
    publishedAt,
    ...overrides,
  };
}

function createMockDiscoveryStore(items: ContentCardDto[]) {
  const captured: Array<Record<string, unknown>> = [];

  const store: DiscoveryStore = {
    async search(built) {
      captured.push(built.filter);
      const sorted = [...items].sort((a, b) => {
        const tDiff =
          new Date(b.publishedAt ?? 0).getTime() -
          new Date(a.publishedAt ?? 0).getTime();
        return tDiff !== 0 ? tDiff : b.id.localeCompare(a.id);
      });

      const orClause = built.filter["$or"] as
        | Array<Record<string, unknown>>
        | undefined;
      let filtered = sorted;
      if (orClause && orClause[0]) {
        const ltDate = (
          orClause[0]["publishedAt"] as { $lt: Date }
        ).$lt.getTime();
        const eqClause = orClause[1] as {
          publishedAt: Date;
          _id: { $lt: string };
        };
        const eqDate = eqClause.publishedAt.getTime();
        const ltId = String(eqClause._id.$lt);
        filtered = sorted.filter((item) => {
          const itemTime = new Date(item.publishedAt ?? 0).getTime();
          return itemTime < ltDate || (itemTime === eqDate && item.id < ltId);
        });
      }

      return filtered.slice(0, built.limit + 1);
    },

    async listFeatured(limit) {
      return items.filter((i) => i.featured).slice(0, limit);
    },
  };

  return { store, captured };
}

describe("Module 4.2 — Discovery, Injection Defense & Index Plan", () => {
  it("always pins status=published and maps facet + text queries safely", () => {
    const parsedAll = discoveryQuerySchema.parse({
      type: "course",
      topic: "appsec",
      tags: "Web, Labs, web",
      tagsMode: "all",
      pricingTier: "free",
      format: "lab",
      q: "ssrf bypass",
      sort: "relevant",
      limit: "20",
    });

    const built = buildDiscoveryQuery(parsedAll);
    expect(built.filter["status"]).toBe("published");
    expect(built.filter["type"]).toBe("course");
    expect(built.filter["topic"]).toBe("appsec");
    expect(built.filter["tags"]).toEqual({ $all: ["web", "labs"] });
    expect(built.filter["meta.pricingTier"]).toBe("free");
    expect(built.filter["meta.format"]).toBe("lab");
    expect(built.filter["$text"]).toEqual({ $search: "ssrf bypass" });
    expect(built.filter["$regex"]).toBeUndefined();
    expect(built.limit).toBe(20);

    const parsedAny = discoveryQuerySchema.parse({ tags: "a,b" });
    expect(buildDiscoveryQuery(parsedAny).filter["tags"]).toEqual({
      $in: ["a", "b"],
    });
  });

  it("rejects status tampering, NoSQL operators, oversized limits, and invalid sorts", async () => {
    const { store } = createMockDiscoveryStore([]);
    const app = createApp({
      clientOrigin: "http://localhost:5173",
      discoveryStore: store,
      isDbReady: () => true,
    });

    const attacks = [
      "/api/v1/content?status=draft",
      "/api/v1/content?authorId=admin",
      "/api/v1/content?tags[$ne]=foo",
      "/api/v1/content?type[$gt]=blog",
      "/api/v1/content?q[$regex]=.*",
      "/api/v1/content?limit=5000",
      "/api/v1/content?limit=0",
      "/api/v1/content?sort=__proto__",
      "/api/v1/content?sort=stats.views",
    ];

    for (const url of attacks) {
      const res = await request(app).get(url);
      expect(res.status, `Expected 400 for ${url}`).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    }
  });

  it("rejects malformed pagination cursors with 400 INVALID_CURSOR", async () => {
    const { store } = createMockDiscoveryStore([]);
    const app = createApp({
      clientOrigin: "http://localhost:5173",
      discoveryStore: store,
      isDbReady: () => true,
    });

    const badRaw = await request(app).get(
      "/api/v1/content?cursor=not-a-valid-cursor",
    );
    expect(badRaw.status).toBe(400);
    expect(badRaw.body.code).toBe("INVALID_CURSOR");

    const badDate = Buffer.from(
      JSON.stringify({ publishedAt: "not-a-date", id: "1" }),
      "utf8",
    ).toString("base64url");
    const badShape = await request(app).get(
      `/api/v1/content?cursor=${encodeURIComponent(badDate)}`,
    );
    expect(badShape.status).toBe(400);
    expect(badShape.body.code).toBe("INVALID_CURSOR");
  });

  it("paginates deterministically with keyset cursors and zero duplicates", async () => {
    const items = [
      makeCard("c", "2026-12-26T12:00:00.000Z"),
      makeCard("b", "2026-12-26T11:00:00.000Z"),
      makeCard("a", "2026-12-26T11:00:00.000Z"),
    ];
    const { store } = createMockDiscoveryStore(items);
    const app = createApp({
      clientOrigin: "http://localhost:5173",
      discoveryStore: store,
      isDbReady: () => true,
    });

    const p1 = await request(app).get("/api/v1/content?limit=2&sort=latest");
    expect(p1.status).toBe(200);
    expect(p1.body.items.map((i: ContentCardDto) => i.id)).toEqual(["c", "b"]);
    expect(p1.body.pageInfo.hasMore).toBe(true);
    expect(p1.body.pageInfo.nextCursor).toBeTruthy();

    const p2 = await request(app).get(
      `/api/v1/content?limit=2&sort=latest&cursor=${encodeURIComponent(p1.body.pageInfo.nextCursor)}`,
    );
    expect(p2.status).toBe(200);
    expect(p2.body.items.map((i: ContentCardDto) => i.id)).toEqual(["a"]);
    expect(p2.body.pageInfo.hasMore).toBe(false);
    expect(p2.body.pageInfo.nextCursor).toBeNull();

    // Ensure valid encoded cursor decodes cleanly round-trip
    const cursor = encodeCursor({
      publishedAt: "2026-12-26T11:00:00.000Z",
      id: "b",
    });
    const roundTrip = await request(app).get(
      `/api/v1/content?limit=2&cursor=${encodeURIComponent(cursor)}`,
    );
    expect(roundTrip.status).toBe(200);
  });

  it("matches /api/v1/content/featured before /api/v1/content/:slug", async () => {
    const { store } = createMockDiscoveryStore([
      makeCard("feat1", "2026-12-26T12:00:00.000Z", { featured: true }),
    ]);

    const dummyPostsStore: ContentStore = {
      async create() {
        throw new Error("not used");
      },
      async findById() {
        return null;
      },
      async findBySlug() {
        return null;
      },
      async listByAuthor() {
        return [];
      },
      async listByStatus() {
        return [];
      },
      async updateById() {
        return null;
      },
      async deleteById() {
        return false;
      },
    };

    const app = createApp({
      clientOrigin: "http://localhost:5173",
      discoveryStore: store,
      contentStore: dummyPostsStore,
      isDbReady: () => true,
    });
    // Ensure standalone router compiles too
    expect(typeof createPostsRouter(dummyPostsStore)).toBe("function");

    const res = await request(app).get("/api/v1/content/featured");
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].id).toBe("feat1");
  });

  it("defines required compound, sparse, and weighted text indexes on ContentModel", () => {
    const indexes = ContentModel.schema.indexes();
    const keys = indexes.map(([spec]) => JSON.stringify(spec));

    expect(keys).toContain(
      JSON.stringify({ status: 1, type: 1, publishedAt: -1, _id: -1 }),
    );
    expect(keys).toContain(
      JSON.stringify({ status: 1, topic: 1, difficulty: 1, publishedAt: -1 }),
    );
    expect(keys).toContain(
      JSON.stringify({ status: 1, tags: 1, publishedAt: -1 }),
    );
    expect(keys).toContain(
      JSON.stringify({ status: 1, featured: 1, publishedAt: -1 }),
    );
    expect(keys).toContain(
      JSON.stringify({ authorId: 1, status: 1, updatedAt: -1 }),
    );
    expect(keys).toContain(
      JSON.stringify({ status: 1, "meta.pricingTier": 1, "meta.format": 1 }),
    );

    const textIdx = indexes.find(
      ([, opts]) => opts?.name === "contents_search_text",
    );
    expect(textIdx).toBeTruthy();
  });
});
