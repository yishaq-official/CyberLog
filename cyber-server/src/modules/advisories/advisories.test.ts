import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import { AppError } from "../../shared/errors.js";
import type { AdvisoryRecord, AdvisoryStore } from "./routes.js";

const CLIENT_ORIGIN = "http://localhost:5173";

function createInMemoryAdvisoryStore(): AdvisoryStore {
  const byId = new Map<string, AdvisoryRecord>();
  return {
    async list(limit) {
      return [...byId.values()]
        .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
        .slice(0, limit);
    },
    async create(input) {
      for (const a of byId.values()) {
        if (a.cve === input.cve) {
          throw new AppError(409, "CVE_EXISTS", "Advisory CVE already exists");
        }
      }
      const record: AdvisoryRecord = { ...input, id: randomUUID() };
      byId.set(record.id, record);
      return { ...record };
    },
    async updateById(id, patch) {
      const existing = byId.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...patch };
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

  const advisoryStore = createInMemoryAdvisoryStore();
  const app = createApp({
    clientOrigin: CLIENT_ORIGIN,
    auth,
    advisoryStore,
    isDbReady: () => true,
  });

  return { app, memDb };
}

async function createUser(
  app: ReturnType<typeof createApp>,
  memDb: { user: Array<Record<string, unknown>> },
  email: string,
  role: "member" | "moderator",
) {
  const res = await request(app)
    .post("/api/auth/sign-up/email")
    .set("Origin", CLIENT_ORIGIN)
    .send({ name: role, email, password: "StrongPassword!1" });
  const u = memDb.user.find((x) => x["email"] === email);
  if (u) u["role"] = role;
  return res.headers["set-cookie"] ?? [];
}

const sampleAdvisory = {
  cve: "cve-2026-4108",
  component: "Linux Kernel (eBPF Verifier)",
  vector: "Local Privilege Escalation",
  cvss: 8.8,
  severity: "CRITICAL",
  status: "ACTIVE EXPLOIT",
  linkedPostSlugs: ["ebpf-verifier-escape"],
};

describe("Module 7.1 — Advisories (Threat Log)", () => {
  it("enforces staff-only CRUD, validation, duplicate CVE conflict, and public reads", async () => {
    const { app, memDb } = createHarness();
    const member = await createUser(app, memDb, "m@cyberlog.sec", "member");
    const mod = await createUser(app, memDb, "mod@cyberlog.sec", "moderator");

    expect((await request(app).post("/api/v1/advisories").send(sampleAdvisory)).status).toBe(401);
    expect(
      (await request(app).post("/api/v1/advisories").set("Cookie", member).send(sampleAdvisory)).status,
    ).toBe(403);

    expect(
      (
        await request(app)
          .post("/api/v1/advisories")
          .set("Cookie", mod)
          .send({ ...sampleAdvisory, cvss: 12.5 })
      ).status,
    ).toBe(400);

    const created = await request(app)
      .post("/api/v1/advisories")
      .set("Cookie", mod)
      .send(sampleAdvisory);
    expect(created.status).toBe(201);
    expect(created.body.advisory.cve).toBe("CVE-2026-4108");

    const dup = await request(app)
      .post("/api/v1/advisories")
      .set("Cookie", mod)
      .send(sampleAdvisory);
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe("CVE_EXISTS");

    const pub = await request(app).get("/api/v1/advisories?limit=5");
    expect(pub.status).toBe(200);
    expect(pub.body.advisories).toHaveLength(1);

    expect((await request(app).get("/api/v1/advisories?limit=999")).status).toBe(400);

    const patched = await request(app)
      .patch(`/api/v1/advisories/${created.body.advisory.id}`)
      .set("Cookie", mod)
      .send({ status: "PATCHED" });
    expect(patched.status).toBe(200);
    expect(patched.body.advisory.status).toBe("PATCHED");

    const del = await request(app)
      .delete(`/api/v1/advisories/${created.body.advisory.id}`)
      .set("Cookie", mod);
    expect(del.status).toBe(204);
  });
});
