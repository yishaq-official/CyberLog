import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import type { ContentRecord, ContentStore } from "../posts/repository.js";
import type {
  AuditLogEntryInput,
  AuditLogStore,
  ReportRecord,
  ReportStore,
} from "./routes.js";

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

function createInMemoryReportStore(): ReportStore {
  const byId = new Map<string, ReportRecord>();
  return {
    async findOpenDuplicate(reporterId, targetType, targetId) {
      for (const r of byId.values()) {
        if (
          r.reporterId === reporterId &&
          r.targetType === targetType &&
          r.targetId === targetId &&
          r.status === "open"
        ) {
          return { ...r };
        }
      }
      return null;
    },
    async create(input) {
      const record: ReportRecord = {
        ...input,
        id: randomUUID(),
        status: "open",
        resolvedBy: null,
        resolvedAt: null,
        resolutionNote: null,
        createdAt: new Date(),
      };
      byId.set(record.id, record);
      return { ...record };
    },
    async findById(id) {
      const r = byId.get(id);
      return r ? { ...r } : null;
    },
    async list(status, limit = 50) {
      return [...byId.values()]
        .filter((r) => !status || r.status === status)
        .slice(0, limit);
    },
    async resolve(id, data) {
      const existing = byId.get(id);
      if (!existing) return null;
      const updated: ReportRecord = {
        ...existing,
        status: data.status,
        resolvedBy: data.resolvedBy,
        resolvedAt: new Date(),
        resolutionNote: data.resolutionNote,
      };
      byId.set(id, updated);
      return { ...updated };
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
  const reportStore = createInMemoryReportStore();
  const app = createApp({
    clientOrigin: CLIENT_ORIGIN,
    auth,
    contentStore,
    auditLogStore,
    reportStore,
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

  it("handles user report creation, duplicate prevention, RBAC, and resolution with audit log", async () => {
    const { app, memDb, auditLogs } = createHarness();
    const memberCookies = await createUser(app, memDb, "rep@cyberlog.sec", "member");
    const modCookies = await createUser(app, memDb, "mod2@cyberlog.sec", "moderator");

    // Unauthenticated report rejected
    const unauth = await request(app).post("/api/v1/reports").send({
      targetType: "content",
      targetId: "post_1",
      reason: "malware_or_phishing",
    });
    expect(unauth.status).toBe(401);

    // Authenticated member submits report
    const created = await request(app)
      .post("/api/v1/reports")
      .set("Cookie", memberCookies)
      .send({
        targetType: "content",
        targetId: "post_1",
        reason: "malware_or_phishing",
        details: "Links to a live executable.",
      });
    expect(created.status).toBe(201);
    expect(created.body.report.status).toBe("open");

    // Duplicate open report blocked
    const dup = await request(app)
      .post("/api/v1/reports")
      .set("Cookie", memberCookies)
      .send({
        targetType: "content",
        targetId: "post_1",
        reason: "spam",
      });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe("DUPLICATE_REPORT");

    // Member cannot list or resolve reports
    expect(
      (
        await request(app)
          .get("/api/v1/moderation/reports")
          .set("Cookie", memberCookies)
      ).status,
    ).toBe(403);

    // Moderator lists open reports and resolves
    const list = await request(app)
      .get("/api/v1/moderation/reports?status=open")
      .set("Cookie", modCookies);
    expect(list.status).toBe(200);
    expect(list.body.reports).toHaveLength(1);

    const reportId = created.body.report.id;
    const resolved = await request(app)
      .post(`/api/v1/moderation/reports/${reportId}/resolve`)
      .set("Cookie", modCookies)
      .send({ action: "resolve", note: "Removed offending post." });
    expect(resolved.status).toBe(200);
    expect(resolved.body.report.status).toBe("resolved");
    expect(auditLogs.at(-1)?.action).toBe("REPORT_RESOLVED");

    // Cannot re-resolve
    const again = await request(app)
      .post(`/api/v1/moderation/reports/${reportId}/resolve`)
      .set("Cookie", modCookies)
      .send({ action: "dismiss" });
    expect(again.status).toBe(409);
  });
});
