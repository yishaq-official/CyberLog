import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import type { ContentRecord, ContentStore } from "../posts/repository.js";
import { ReactionModel, type ReactionKind } from "./model.js";
import type { BookmarkStore, ReactionStore } from "./routes.js";

const CLIENT_ORIGIN = "http://localhost:5173";

function createHarness() {
  const memDb = {
    user: [] as Array<Record<string, unknown>>,
    session: [] as Array<Record<string, unknown>>,
    account: [] as Array<Record<string, unknown>>,
    verification: [] as Array<Record<string, unknown>>,
  };
  const contents = new Map<string, ContentRecord>();
  const reactionKeys = new Set<string>();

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
    async listByAuthor() {
      return [];
    },
    async listByStatus() {
      return [];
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
    async add() {
      return { created: false };
    },
    async remove() {
      return { removed: false };
    },
    async has() {
      return false;
    },
    async listContentIdsByUser() {
      return [];
    },
  };

  const reactionStore: ReactionStore = {
    async add(userId, contentId, kind) {
      const key = `${userId}:${contentId}:${kind}`;
      if (reactionKeys.has(key)) return { created: false };
      reactionKeys.add(key);
      const post = contents.get(contentId);
      if (post) post.stats.reactions += 1;
      return { created: true };
    },
    async remove(userId, contentId, kind) {
      const key = `${userId}:${contentId}:${kind}`;
      if (!reactionKeys.delete(key)) return { removed: false };
      const post = contents.get(contentId);
      if (post && post.stats.reactions > 0) post.stats.reactions -= 1;
      return { removed: true };
    },
    async listByUserForContent(userId, contentId) {
      const out: ReactionKind[] = [];
      for (const key of reactionKeys) {
        const [u, c, k] = key.split(":");
        if (u === userId && c === contentId && k) out.push(k as ReactionKind);
      }
      return out;
    },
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

  const app = createApp({
    clientOrigin: CLIENT_ORIGIN,
    auth,
    contentStore,
    bookmarkStore,
    reactionStore,
    isDbReady: () => true,
  });

  return { app, memDb, contents };
}

describe("Module 6.2 — Reactions & Atomic Counters", () => {
  it("enforces auth, valid kinds, published-only targets, and idempotent counters", async () => {
    const { app, memDb, contents } = createHarness();
    const res = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({ name: "Alice", email: "alice@cyberlog.sec", password: "StrongPassword!1" });
    const cookies = res.headers["set-cookie"] ?? [];
    const u = memDb.user.find((x) => x["email"] === "alice@cyberlog.sec");
    if (u) u["emailVerified"] = true;

    expect((await request(app).put("/api/v1/content/p1/reactions/upvote")).status).toBe(401);

    const badKind = await request(app)
      .put("/api/v1/content/p1/reactions/hacked")
      .set("Cookie", cookies);
    expect(badKind.status).toBe(400);

    const draft = await request(app)
      .post("/api/v1/content")
      .set("Cookie", cookies)
      .send({
        type: "blog",
        title: "Reaction Test Post",
        summary: "Summary text with enough characters for validation rules.",
        bodyMarkdown:
          "Long enough markdown body content so the content schema accepts this test post cleanly.",
        topic: "offensive",
        tags: ["sec"],
        difficulty: "beginner",
        meta: {},
      });
    const postId = draft.body.item.id;

    // Draft rejected
    expect(
      (await request(app).put(`/api/v1/content/${postId}/reactions/upvote`).set("Cookie", cookies)).status,
    ).toBe(404);

    // Publish
    await request(app).post(`/api/v1/content/${postId}/publish`).set("Cookie", cookies);

    // Double PUT idempotent
    expect(
      (await request(app).put(`/api/v1/content/${postId}/reactions/upvote`).set("Cookie", cookies)).status,
    ).toBe(200);
    expect(
      (await request(app).put(`/api/v1/content/${postId}/reactions/upvote`).set("Cookie", cookies)).status,
    ).toBe(200);
    expect(contents.get(postId)?.stats.reactions).toBe(1);

    const mine = await request(app)
      .get(`/api/v1/content/${postId}/reactions/me`)
      .set("Cookie", cookies);
    expect(mine.body.kinds).toEqual(["upvote"]);

    // Double DELETE idempotent
    expect(
      (await request(app).delete(`/api/v1/content/${postId}/reactions/upvote`).set("Cookie", cookies)).status,
    ).toBe(200);
    expect(
      (await request(app).delete(`/api/v1/content/${postId}/reactions/upvote`).set("Cookie", cookies)).status,
    ).toBe(200);
    expect(contents.get(postId)?.stats.reactions).toBe(0);
  });

  it("defines unique compound index on ReactionModel (userId, contentId, kind)", () => {
    const indexes = ReactionModel.schema.indexes();
    const uniqueIdx = indexes.find(
      ([spec, opts]) =>
        JSON.stringify(spec) ===
          JSON.stringify({ userId: 1, contentId: 1, kind: 1 }) &&
        opts?.unique === true,
    );
    expect(uniqueIdx).toBeTruthy();
  });
});
