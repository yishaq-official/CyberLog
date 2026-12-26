import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import type { ContentRecord, ContentStore } from "../posts/repository.js";
import { BookmarkModel } from "./model.js";
import type { BookmarkStore } from "./routes.js";

const CLIENT_ORIGIN = "http://localhost:5173";

function createInMemoryStores() {
  const contents = new Map<string, ContentRecord>();
  const bookmarks = new Map<string, string[]>(); // userId -> contentId[]

  const contentStore: ContentStore = {
    async create(input) {
      const now = new Date();
      const record: ContentRecord = {
        ...input,
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      contents.set(record.id, record);
      return { ...record, stats: { ...record.stats } };
    },
    async findById(id) {
      const found = contents.get(id);
      return found ? { ...found, stats: { ...found.stats } } : null;
    },
    async findBySlug(slug) {
      for (const c of contents.values()) {
        if (c.slug === slug) return { ...c };
      }
      return null;
    },
    async listByAuthor(authorId, status) {
      return [...contents.values()].filter(
        (c) => c.authorId === authorId && (!status || c.status === status),
      );
    },
    async listByStatus(status, limit = 50) {
      return [...contents.values()]
        .filter((c) => c.status === status)
        .slice(0, limit);
    },
    async updateById(id, patch) {
      const existing = contents.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...patch, updatedAt: new Date() };
      contents.set(id, updated);
      return { ...updated };
    },
    async deleteById(id) {
      return contents.delete(id);
    },
  };

  const bookmarkStore: BookmarkStore = {
    async add(userId, contentId) {
      const list = bookmarks.get(userId) ?? [];
      if (list.includes(contentId)) return { created: false };
      bookmarks.set(userId, [contentId, ...list]);
      const post = contents.get(contentId);
      if (post) post.stats.bookmarks += 1;
      return { created: true };
    },
    async remove(userId, contentId) {
      const list = bookmarks.get(userId) ?? [];
      if (!list.includes(contentId)) return { removed: false };
      bookmarks.set(
        userId,
        list.filter((id) => id !== contentId),
      );
      const post = contents.get(contentId);
      if (post && post.stats.bookmarks > 0) post.stats.bookmarks -= 1;
      return { removed: true };
    },
    async has(userId, contentId) {
      return (bookmarks.get(userId) ?? []).includes(contentId);
    },
    async listContentIdsByUser(userId, limit = 50) {
      return (bookmarks.get(userId) ?? []).slice(0, limit);
    },
  };

  return { contentStore, bookmarkStore, contents };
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

  const stores = createInMemoryStores();
  const app = createApp({
    clientOrigin: CLIENT_ORIGIN,
    auth,
    contentStore: stores.contentStore,
    bookmarkStore: stores.bookmarkStore,
    isDbReady: () => true,
  });

  return { app, memDb, ...stores };
}

async function signUp(
  app: ReturnType<typeof createApp>,
  memDb: { user: Array<Record<string, unknown>> },
  email: string,
) {
  const res = await request(app)
    .post("/api/auth/sign-up/email")
    .set("Origin", CLIENT_ORIGIN)
    .send({ name: "User", email, password: "StrongPassword!1" });
  const u = memDb.user.find((x) => x["email"] === email);
  if (u) u["emailVerified"] = true;
  return res.headers["set-cookie"] ?? [];
}

describe("Module 6.1 — Bookmarks & Idempotency", () => {
  it("requires auth and rejects bookmarking drafts", async () => {
    const { app, memDb } = createHarness();
    const alice = await signUp(app, memDb, "alice@cyberlog.sec");

    expect((await request(app).get("/api/v1/me/bookmarks")).status).toBe(401);
    expect((await request(app).put("/api/v1/me/bookmarks/x")).status).toBe(401);

    const draft = await request(app)
      .post("/api/v1/content")
      .set("Cookie", alice)
      .send({
        type: "blog",
        title: "Private Draft Entry",
        summary: "Draft summary with enough characters to satisfy validation.",
        bodyMarkdown:
          "Long enough markdown body content so the content schema accepts this test draft cleanly.",
        topic: "offensive",
        tags: ["test"],
        difficulty: "beginner",
        meta: {},
      });

    const res = await request(app)
      .put(`/api/v1/me/bookmarks/${draft.body.item.id}`)
      .set("Cookie", alice);
    expect(res.status).toBe(404);
  });

  it("handles idempotent add/remove without inflating or underflowing counters", async () => {
    const { app, memDb, contents } = createHarness();
    const alice = await signUp(app, memDb, "alice@cyberlog.sec");
    const bob = await signUp(app, memDb, "bob@cyberlog.sec");

    const draft = await request(app)
      .post("/api/v1/content")
      .set("Cookie", alice)
      .send({
        type: "blog",
        title: "Published Bookmark Target",
        summary: "Published summary with enough characters to pass validation.",
        bodyMarkdown:
          "Long enough markdown body content so the content schema accepts this test post cleanly.",
        topic: "appsec",
        tags: ["web"],
        difficulty: "intermediate",
        meta: {},
      });
    const postId = draft.body.item.id;
    await request(app)
      .post(`/api/v1/content/${postId}/publish`)
      .set("Cookie", alice);

    // Double PUT stays idempotent (count = 1)
    expect(
      (await request(app).put(`/api/v1/me/bookmarks/${postId}`).set("Cookie", alice)).status,
    ).toBe(200);
    expect(
      (await request(app).put(`/api/v1/me/bookmarks/${postId}`).set("Cookie", alice)).status,
    ).toBe(200);
    expect(contents.get(postId)?.stats.bookmarks).toBe(1);

    const status = await request(app)
      .get(`/api/v1/me/bookmarks/${postId}/status`)
      .set("Cookie", alice);
    expect(status.body.bookmarked).toBe(true);

    // Isolated per user
    const bobList = await request(app)
      .get("/api/v1/me/bookmarks")
      .set("Cookie", bob);
    expect(bobList.body.items).toHaveLength(0);

    // Double DELETE stays idempotent (count = 0, never negative)
    expect(
      (await request(app).delete(`/api/v1/me/bookmarks/${postId}`).set("Cookie", alice)).status,
    ).toBe(200);
    expect(
      (await request(app).delete(`/api/v1/me/bookmarks/${postId}`).set("Cookie", alice)).status,
    ).toBe(200);
    expect(contents.get(postId)?.stats.bookmarks).toBe(0);
  });

  it("defines unique compound index on BookmarkModel (userId, contentId)", () => {
    const indexes = BookmarkModel.schema.indexes();
    const uniqueIdx = indexes.find(
      ([spec, opts]) =>
        JSON.stringify(spec) === JSON.stringify({ userId: 1, contentId: 1 }) &&
        opts?.unique === true,
    );
    expect(uniqueIdx).toBeTruthy();
  });
});
