import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import type { ContentRecord, ContentStore } from "./repository.js";

const CLIENT_ORIGIN = "http://localhost:5173";

function createInMemoryContentStore(): ContentStore {
  const byId = new Map<string, ContentRecord>();

  return {
    async create(input) {
      const now = new Date();
      const record: ContentRecord = {
        ...input,
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      byId.set(record.id, record);
      return { ...record, tags: [...record.tags], meta: { ...record.meta }, stats: { ...record.stats } };
    },

    async findById(id) {
      const found = byId.get(id);
      return found ? { ...found, tags: [...found.tags], meta: { ...found.meta }, stats: { ...found.stats } } : null;
    },

    async findBySlug(slug) {
      for (const item of byId.values()) {
        if (item.slug === slug) {
          return { ...item, tags: [...item.tags], meta: { ...item.meta }, stats: { ...item.stats } };
        }
      }
      return null;
    },

    async listByAuthor(authorId, status) {
      return [...byId.values()]
        .filter(
          (item) =>
            item.authorId === authorId &&
            (status === undefined || item.status === status),
        )
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    },

    async listByStatus(status, limit = 50) {
      return [...byId.values()]
        .filter((item) => item.status === status)
        .slice(0, limit);
    },

    async updateById(id, patch) {
      const existing = byId.get(id);
      if (!existing) return null;
      const updated: ContentRecord = {
        ...existing,
        ...patch,
        updatedAt: new Date(),
      };
      byId.set(id, updated);
      return { ...updated, tags: [...updated.tags], meta: { ...updated.meta }, stats: { ...updated.stats } };
    },

    async deleteById(id) {
      return byId.delete(id);
    },
  };
}

function createHarness() {
  const memDb = {
    user: [] as Array<Record<string, unknown>>,
    session: [] as Array<Record<string, unknown>>,
    account: [] as Array<Record<string, unknown>>,
    verification: [] as Array<Record<string, unknown>>,
  };

  const auth = betterAuth(
    buildAuthOptions(
      {
        secret: "test-secret-key-at-least-32-chars-long",
        baseURL: "http://localhost:3000",
        clientOrigin: CLIENT_ORIGIN,
        nodeEnv: "test",
        mailer: {
          async sendVerificationEmail() {},
          async sendPasswordResetEmail() {},
        },
      },
      memoryAdapter(memDb),
    ),
  ) as unknown as Auth;

  const contentStore = createInMemoryContentStore();
  const app = createApp({
    clientOrigin: CLIENT_ORIGIN,
    auth,
    contentStore,
    isDbReady: () => true,
  });

  return { app, memDb, contentStore };
}

async function createUser(
  app: ReturnType<typeof createApp>,
  memDb: { user: Array<Record<string, unknown>> },
  opts: { name: string; email: string; verified?: boolean; role?: "member" | "moderator" | "admin" },
) {
  const res = await request(app)
    .post("/api/auth/sign-up/email")
    .set("Origin", CLIENT_ORIGIN)
    .send({ name: opts.name, email: opts.email, password: "StrongPassword!1" });

  const user = memDb.user.find((u) => u["email"] === opts.email);
  if (user) {
    if (opts.verified) user["emailVerified"] = true;
    if (opts.role) user["role"] = opts.role;
  }

  return {
    id: String(res.body.user.id),
    cookies: res.headers["set-cookie"] ?? [],
  };
}

const blogPayload = {
  type: "blog" as const,
  title: "Understanding Kernel Heap Grooming",
  summary:
    "Practical notes on slab allocator behavior, object lifetimes, and defensive hardening patterns.",
  bodyMarkdown:
    "This write-up explores slab caches, freelist hardening mitigations, and how modern kernels constrain heap shaping.",
  topic: "offensive",
  tags: ["kernel", "heap"],
  difficulty: "advanced" as const,
  meta: {},
};

const coursePayload = {
  type: "course" as const,
  title: "PortSwigger Web Security Academy",
  summary:
    "Hands-on free interactive web security training covering SQLi, SSRF, auth flaws, and access control.",
  bodyMarkdown:
    "Recommended foundational track featuring interactive labs mapped directly to real-world web vulnerability classes.",
  topic: "appsec",
  tags: ["web", "labs"],
  difficulty: "beginner" as const,
  meta: {
    provider: "PortSwigger",
    format: "lab" as const,
    pricingTier: "free" as const,
    externalUrl: "https://portswigger.net/web-security",
  },
};

describe("Module 3.4 — Content Authorization & Lifecycle", () => {
  it("requires authentication to create content", async () => {
    const { app } = createHarness();
    const res = await request(app).post("/api/v1/content").send(blogPayload);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHORIZED");
  });

  it("allows unverified users to draft but blocks publishing with 403 EMAIL_NOT_VERIFIED", async () => {
    const { app, memDb } = createHarness();
    const author = await createUser(app, memDb, {
      name: "Unverified",
      email: "unv@cyberlog.sec",
      verified: false,
    });

    const created = await request(app)
      .post("/api/v1/content")
      .set("Cookie", author.cookies)
      .send(blogPayload);
    expect(created.status).toBe(201);
    expect(created.body.item.status).toBe("draft");

    const pub = await request(app)
      .post(`/api/v1/content/${created.body.item.id}/publish`)
      .set("Cookie", author.cookies);
    expect(pub.status).toBe(403);
    expect(pub.body.code).toBe("EMAIL_NOT_VERIFIED");
  });

  it("publishes blog directly and routes course submissions to pending_review", async () => {
    const { app, memDb } = createHarness();
    const author = await createUser(app, memDb, {
      name: "Alice",
      email: "alice@cyberlog.sec",
      verified: true,
    });

    const blog = await request(app)
      .post("/api/v1/content")
      .set("Cookie", author.cookies)
      .send(blogPayload);
    const blogPub = await request(app)
      .post(`/api/v1/content/${blog.body.item.id}/publish`)
      .set("Cookie", author.cookies);
    expect(blogPub.status).toBe(200);
    expect(blogPub.body.item.status).toBe("published");
    expect(blogPub.body.item.publishedAt).toBeTruthy();

    const guestReadBlog = await request(app).get(
      `/api/v1/content/${blog.body.item.slug}`,
    );
    expect(guestReadBlog.status).toBe(200);

    const course = await request(app)
      .post("/api/v1/content")
      .set("Cookie", author.cookies)
      .send(coursePayload);
    const coursePub = await request(app)
      .post(`/api/v1/content/${course.body.item.id}/publish`)
      .set("Cookie", author.cookies);
    expect(coursePub.status).toBe(200);
    expect(coursePub.body.item.status).toBe("pending_review");

    // Pending course must stay hidden from public guests (404)
    const guestReadCourse = await request(app).get(
      `/api/v1/content/${course.body.item.slug}`,
    );
    expect(guestReadCourse.status).toBe(404);

    // Owner can still view own pending submission
    const ownerReadCourse = await request(app)
      .get(`/api/v1/content/${course.body.item.slug}`)
      .set("Cookie", author.cookies);
    expect(ownerReadCourse.status).toBe(200);
  });

  it("enforces full IDOR protection between authors", async () => {
    const { app, memDb } = createHarness();
    const alice = await createUser(app, memDb, {
      name: "Alice",
      email: "alice@cyberlog.sec",
      verified: true,
    });
    const bob = await createUser(app, memDb, {
      name: "Bob",
      email: "bob@cyberlog.sec",
      verified: true,
    });

    const created = await request(app)
      .post("/api/v1/content")
      .set("Cookie", alice.cookies)
      .send(blogPayload);
    const { id, slug } = created.body.item;

    // Bob cannot read Alice's draft (returns 404 to prevent existence disclosure)
    const readDraft = await request(app)
      .get(`/api/v1/content/${slug}`)
      .set("Cookie", bob.cookies);
    expect(readDraft.status).toBe(404);

    // Bob cannot edit, publish, unpublish, or delete Alice's draft
    expect(
      (
        await request(app)
          .patch(`/api/v1/content/${id}`)
          .set("Cookie", bob.cookies)
          .send({ title: "Hijacked Title" })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/v1/content/${id}/publish`)
          .set("Cookie", bob.cookies)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/v1/content/${id}/unpublish`)
          .set("Cookie", bob.cookies)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .delete(`/api/v1/content/${id}`)
          .set("Cookie", bob.cookies)
      ).status,
    ).toBe(403);

    // Bob's /me/content does not include Alice's draft
    const bobList = await request(app)
      .get("/api/v1/me/content")
      .set("Cookie", bob.cookies);
    expect(bobList.status).toBe(200);
    expect(bobList.body.items).toHaveLength(0);
  });

  it("re-routes published course back to pending_review if edited by non-staff and validates meta", async () => {
    const { app, memDb, contentStore } = createHarness();
    const author = await createUser(app, memDb, {
      name: "Alice",
      email: "alice@cyberlog.sec",
      verified: true,
    });
    const mod = await createUser(app, memDb, {
      name: "Mod",
      email: "mod@cyberlog.sec",
      verified: true,
      role: "moderator",
    });

    const created = await request(app)
      .post("/api/v1/content")
      .set("Cookie", author.cookies)
      .send(coursePayload);
    const id = created.body.item.id;

    // Moderator approves/publishes
    const approved = await request(app)
      .post(`/api/v1/content/${id}/publish`)
      .set("Cookie", mod.cookies);
    expect(approved.status).toBe(200);
    expect(approved.body.item.status).toBe("published");

    // Bad meta URL on PATCH is rejected
    const badMeta = await request(app)
      .patch(`/api/v1/content/${id}`)
      .set("Cookie", author.cookies)
      .send({
        meta: {
          ...coursePayload.meta,
          externalUrl: "javascript:alert(1)",
        },
      });
    expect(badMeta.status).toBe(400);
    expect(badMeta.body.code).toBe("VALIDATION_ERROR");

    // Valid edit by author returns course to pending_review
    const edited = await request(app)
      .patch(`/api/v1/content/${id}`)
      .set("Cookie", author.cookies)
      .send({ title: "Updated PortSwigger Academy Guide" });
    expect(edited.status).toBe(200);
    expect(edited.body.item.status).toBe("pending_review");

    // Archived item cannot be published directly
    await contentStore.updateById(id, { status: "archived" });
    const archivedPub = await request(app)
      .post(`/api/v1/content/${id}/publish`)
      .set("Cookie", mod.cookies);
    expect(archivedPub.status).toBe(409);
    expect(archivedPub.body.code).toBe("INVALID_STATE");
  });

  it("handles duplicate titles with unique slugs, unpublish, and delete cleanly", async () => {
    const { app, memDb } = createHarness();
    const author = await createUser(app, memDb, {
      name: "Alice",
      email: "alice@cyberlog.sec",
      verified: true,
    });

    const first = await request(app)
      .post("/api/v1/content")
      .set("Cookie", author.cookies)
      .send(blogPayload);
    const second = await request(app)
      .post("/api/v1/content")
      .set("Cookie", author.cookies)
      .send(blogPayload);

    expect(first.body.item.slug).not.toBe(second.body.item.slug);

    await request(app)
      .post(`/api/v1/content/${first.body.item.id}/publish`)
      .set("Cookie", author.cookies);

    const unpub = await request(app)
      .post(`/api/v1/content/${first.body.item.id}/unpublish`)
      .set("Cookie", author.cookies);
    expect(unpub.status).toBe(200);
    expect(unpub.body.item.status).toBe("draft");

    const guestAfterUnpub = await request(app).get(
      `/api/v1/content/${first.body.item.slug}`,
    );
    expect(guestAfterUnpub.status).toBe(404);

    const del = await request(app)
      .delete(`/api/v1/content/${first.body.item.id}`)
      .set("Cookie", author.cookies);
    expect(del.status).toBe(204);
  });
});
