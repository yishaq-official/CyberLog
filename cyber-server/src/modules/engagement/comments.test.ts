import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import type { ContentRecord, ContentStore } from "../posts/repository.js";
import type { BookmarkStore, CommentRecord, CommentStore, ReactionStore } from "./routes.js";

const CLIENT_ORIGIN = "http://localhost:5173";

function createHarness() {
  const memDb = {
    user: [] as Array<Record<string, unknown>>,
    session: [] as Array<Record<string, unknown>>,
    account: [] as Array<Record<string, unknown>>,
    verification: [] as Array<Record<string, unknown>>,
  };
  const contents = new Map<string, ContentRecord>();
  const comments = new Map<string, CommentRecord>();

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
    async add() { return { created: false }; },
    async remove() { return { removed: false }; },
    async has() { return false; },
    async listContentIdsByUser() { return []; },
  };
  const reactionStore: ReactionStore = {
    async add() { return { created: false }; },
    async remove() { return { removed: false }; },
    async listByUserForContent() { return []; },
  };
  const commentStore: CommentStore = {
    async create(input) {
      const now = new Date();
      const record: CommentRecord = {
        id: randomUUID(),
        ...input,
        isDeleted: false,
        createdAt: now,
        updatedAt: now,
      };
      comments.set(record.id, record);
      const post = contents.get(input.contentId);
      if (post) post.stats.comments += 1;
      return { ...record };
    },
    async findById(id) {
      const c = comments.get(id);
      return c ? { ...c } : null;
    },
    async listByContent(contentId) {
      return [...comments.values()].filter((c) => c.contentId === contentId);
    },
    async updateBody(id, body) {
      const c = comments.get(id);
      if (!c) return null;
      const updated = { ...c, body, updatedAt: new Date() };
      comments.set(id, updated);
      return { ...updated };
    },
    async softDelete(id) {
      const c = comments.get(id);
      if (!c || c.isDeleted) return false;
      comments.set(id, { ...c, isDeleted: true, body: "" });
      const post = contents.get(c.contentId);
      if (post && post.stats.comments > 0) post.stats.comments -= 1;
      return true;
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
    commentStore,
    isDbReady: () => true,
  });

  return { app, memDb, contents };
}

async function createUser(
  app: ReturnType<typeof createApp>,
  memDb: { user: Array<Record<string, unknown>> },
  email: string,
  role: "member" | "moderator" = "member",
) {
  const res = await request(app)
    .post("/api/auth/sign-up/email")
    .set("Origin", CLIENT_ORIGIN)
    .send({ name: role, email, password: "StrongPassword!1" });
  const u = memDb.user.find((x) => x["email"] === email);
  if (u) {
    u["emailVerified"] = true;
    u["role"] = role;
  }
  return res.headers["set-cookie"] ?? [];
}

async function publishPost(
  app: ReturnType<typeof createApp>,
  cookies: string[],
  title: string,
) {
  const created = await request(app)
    .post("/api/v1/content")
    .set("Cookie", cookies)
    .send({
      type: "blog",
      title,
      summary: "Summary text with enough characters for validation rules.",
      bodyMarkdown:
        "Long enough markdown body content so the content schema accepts this test post cleanly.",
      topic: "appsec",
      tags: ["web"],
      difficulty: "intermediate",
      meta: {},
    });
  await request(app)
    .post(`/api/v1/content/${created.body.item.id}/publish`)
    .set("Cookie", cookies);
  return created.body.item.id as string;
}

describe("Module 6.3 — Bounded Comments", () => {
  it("enforces max depth 2 and prevents cross-post parent spoofing", async () => {
    const { app, memDb, contents } = createHarness();
    const alice = await createUser(app, memDb, "alice@cyberlog.sec");
    const post1 = await publishPost(app, alice, "Primary Thread Post");
    const post2 = await publishPost(app, alice, "Secondary Thread Post");

    const d0 = await request(app)
      .post(`/api/v1/content/${post1}/comments`)
      .set("Cookie", alice)
      .send({ body: "Root comment" });
    expect(d0.status).toBe(201);
    expect(d0.body.comment.depth).toBe(0);

    const d1 = await request(app)
      .post(`/api/v1/content/${post1}/comments`)
      .set("Cookie", alice)
      .send({ body: "Reply level 1", parentId: d0.body.comment.id });
    expect(d1.status).toBe(201);
    expect(d1.body.comment.depth).toBe(1);

    const d2 = await request(app)
      .post(`/api/v1/content/${post1}/comments`)
      .set("Cookie", alice)
      .send({ body: "Reply level 2", parentId: d1.body.comment.id });
    expect(d2.status).toBe(201);
    expect(d2.body.comment.depth).toBe(2);

    const d3 = await request(app)
      .post(`/api/v1/content/${post1}/comments`)
      .set("Cookie", alice)
      .send({ body: "Too deep", parentId: d2.body.comment.id });
    expect(d3.status).toBe(400);
    expect(d3.body.code).toBe("MAX_DEPTH_EXCEEDED");

    // Cross-post parent spoofing rejected
    const spoof = await request(app)
      .post(`/api/v1/content/${post2}/comments`)
      .set("Cookie", alice)
      .send({ body: "Cross-post reply", parentId: d0.body.comment.id });
    expect(spoof.status).toBe(400);
    expect(spoof.body.code).toBe("INVALID_PARENT");

    expect(contents.get(post1)?.stats.comments).toBe(3);
  });

  it("enforces ownership on edit/delete, allows moderator soft-delete, and masks deleted text", async () => {
    const { app, memDb, contents } = createHarness();
    const alice = await createUser(app, memDb, "alice@cyberlog.sec");
    const bob = await createUser(app, memDb, "bob@cyberlog.sec");
    const mod = await createUser(app, memDb, "mod@cyberlog.sec", "moderator");

    const postId = await publishPost(app, alice, "Comment Ownership Post");
    const created = await request(app)
      .post(`/api/v1/content/${postId}/comments`)
      .set("Cookie", alice)
      .send({ body: "Original note" });
    const cid = created.body.comment.id;

    expect(
      (await request(app).patch(`/api/v1/comments/${cid}`).set("Cookie", bob).send({ body: "Hijack" })).status,
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/v1/comments/${cid}`).set("Cookie", bob)).status,
    ).toBe(403);

    const edited = await request(app)
      .patch(`/api/v1/comments/${cid}`)
      .set("Cookie", alice)
      .send({ body: "Updated note" });
    expect(edited.status).toBe(200);
    expect(edited.body.comment.body).toBe("Updated note");

    // Moderator soft-deletes
    expect(
      (await request(app).delete(`/api/v1/comments/${cid}`).set("Cookie", mod)).status,
    ).toBe(204);
    // Repeat delete is idempotent
    expect(
      (await request(app).delete(`/api/v1/comments/${cid}`).set("Cookie", mod)).status,
    ).toBe(204);
    expect(contents.get(postId)?.stats.comments).toBe(0);

    const list = await request(app).get(`/api/v1/content/${postId}/comments`);
    expect(list.body.comments[0].isDeleted).toBe(true);
    expect(list.body.comments[0].body).toBe("[deleted]");
    expect(list.body.comments[0].author).toBeNull();
  });
});
