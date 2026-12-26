import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import type { ContentRecord, ContentStore } from "../posts/repository.js";
import type { AuditLogEntryInput, AuditLogStore } from "./routes.js";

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
      return { ...record };
    },
    async findById(id) {
      const found = byId.get(id);
      return found ? { ...found } : null;
    },
    async findBySlug(slug) {
      for (const item of byId.values()) {
        if (item.slug === slug) return { ...item };
      }
      return null;
    },
    async listByAuthor(authorId, status) {
      return [...byId.values()].filter(
        (i) => i.authorId === authorId && (!status || i.status === status),
      );
    },
    async listByStatus(status, limit = 50) {
      return [...byId.values()]
        .filter((i) => i.status === status)
        .slice(0, limit);
    },
    async updateById(id, patch) {
      const existing = byId.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...patch, updatedAt: new Date() };
      byId.set(id, updated);
      return { ...updated };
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
  const auditLogs: AuditLogEntryInput[] = [];
  const auditLogStore: AuditLogStore = {
    async append(entry) {
      auditLogs.push(entry);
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

  const contentStore = createInMemoryContentStore();
  const app = createApp({
    clientOrigin: CLIENT_ORIGIN,
    auth,
    contentStore,
    auditLogStore,
    isDbReady: () => true,
  });

  return { app, memDb, contentStore, auditLogs };
}

async function createUser(
  app: ReturnType<typeof createApp>,
  memDb: { user: Array<Record<string, unknown>> },
  email: string,
  role: "member" | "moderator" | "admin",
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

const courseInput = {
  type: "course" as const,
  title: "Offensive Windows Internals",
  summary:
    "External course covering Windows process internals, tokens, and defensive auditing hooks.",
  bodyMarkdown:
    "Recommended intermediate course with practical hands-on kernel and user-mode debugging labs.",
  topic: "malware-lab",
  tags: ["windows", "reversing"],
  difficulty: "intermediate" as const,
  meta: {
    provider: "External Lab",
    format: "lab" as const,
    pricingTier: "freemium" as const,
    externalUrl: "https://example.org/windows-internals",
  },
};

describe("Module 5.1 — Moderation Queue & Audit Logs", () => {
  it("blocks guests (401) and members (403) from moderation endpoints", async () => {
    const { app, memDb } = createHarness();
    const memberCookies = await createUser(app, memDb, "m@cyberlog.sec", "member");

    expect((await request(app).get("/api/v1/moderation/queue")).status).toBe(401);
    expect(
      (
        await request(app)
          .get("/api/v1/moderation/queue")
          .set("Cookie", memberCookies)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/moderation/content/123/decision")
          .set("Cookie", memberCookies)
          .send({ decision: "approve" })
      ).status,
    ).toBe(403);
  });

  it("allows moderator to approve and reject pending items with audit_logs records", async () => {
    const { app, memDb, auditLogs } = createHarness();
    const memberCookies = await createUser(app, memDb, "author@cyberlog.sec", "member");
    const modCookies = await createUser(app, memDb, "mod@cyberlog.sec", "moderator");

    // Submit two courses -> pending_review
    const c1 = await request(app)
      .post("/api/v1/content")
      .set("Cookie", memberCookies)
      .send(courseInput);
    await request(app)
      .post(`/api/v1/content/${c1.body.item.id}/publish`)
      .set("Cookie", memberCookies);

    const c2 = await request(app)
      .post("/api/v1/content")
      .set("Cookie", memberCookies)
      .send({ ...courseInput, title: "Second Recommended Course" });
    await request(app)
      .post(`/api/v1/content/${c2.body.item.id}/publish`)
      .set("Cookie", memberCookies);

    const queue = await request(app)
      .get("/api/v1/moderation/queue")
      .set("Cookie", modCookies);
    expect(queue.status).toBe(200);
    expect(queue.body.items).toHaveLength(2);

    // Approve c1
    const approve = await request(app)
      .post(`/api/v1/moderation/content/${c1.body.item.id}/decision`)
      .set("Cookie", modCookies)
      .send({ decision: "approve", note: "Looks accurate and high signal." });
    expect(approve.status).toBe(200);
    expect(approve.body.item.status).toBe("published");
    expect(approve.body.item.publishedAt).toBeTruthy();

    // Reject c2
    const reject = await request(app)
      .post(`/api/v1/moderation/content/${c2.body.item.id}/decision`)
      .set("Cookie", modCookies)
      .send({ decision: "reject", note: "Please verify external link." });
    expect(reject.status).toBe(200);
    expect(reject.body.item.status).toBe("draft");
    expect(reject.body.item.reviewNote).toBe("Please verify external link.");

    // Deciding an already-published item fails cleanly (409)
    const repeat = await request(app)
      .post(`/api/v1/moderation/content/${c1.body.item.id}/decision`)
      .set("Cookie", modCookies)
      .send({ decision: "reject" });
    expect(repeat.status).toBe(409);
    expect(repeat.body.code).toBe("INVALID_STATE");

    // Verify immutable audit log entries
    expect(auditLogs).toHaveLength(2);
    expect(auditLogs[0]?.action).toBe("CONTENT_APPROVED");
    expect(auditLogs[1]?.action).toBe("CONTENT_REJECTED");
  });
});
