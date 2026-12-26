import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import { AppError } from "../../shared/errors.js";
import type { ProfileStore } from "./repository.js";

const CLIENT_ORIGIN = "http://localhost:5173";

function createInMemoryProfileStore(memDb: {
  user: Array<Record<string, unknown>>;
}): ProfileStore {
  return {
    async findPublicByHandle(handle) {
      const doc = memDb.user.find(
        (u) => u["handle"] === handle && u["isBanned"] !== true,
      );
      if (!doc) return null;
      return {
        handle: String(doc["handle"]),
        name: String(doc["name"] ?? ""),
        bio: String(doc["bio"] ?? ""),
        image: typeof doc["image"] === "string" ? doc["image"] : null,
        specialties: Array.isArray(doc["specialties"])
          ? (doc["specialties"] as string[])
          : [],
        links:
          doc["links"] && typeof doc["links"] === "object"
            ? (doc["links"] as Record<string, string>)
            : {},
        joinedAt:
          doc["createdAt"] instanceof Date
            ? doc["createdAt"].toISOString()
            : null,
      };
    },

    async updateById(userId, patch) {
      const doc = memDb.user.find(
        (u) => String(u["id"] ?? u["_id"]) === userId,
      );
      if (!doc) return null;

      if (patch.handle !== undefined) {
        const taken = memDb.user.find(
          (u) =>
            u["handle"] === patch.handle &&
            String(u["id"] ?? u["_id"]) !== userId,
        );
        if (taken) {
          throw new AppError(
            409,
            "HANDLE_TAKEN",
            "This handle is already in use",
          );
        }
        doc["handle"] = patch.handle;
      }
      if (patch.name !== undefined) doc["name"] = patch.name;
      if (patch.bio !== undefined) doc["bio"] = patch.bio;
      if (patch.specialties !== undefined) doc["specialties"] = patch.specialties;
      if (patch.links !== undefined) doc["links"] = patch.links;

      return {
        id: userId,
        name: String(doc["name"] ?? ""),
        handle: typeof doc["handle"] === "string" ? doc["handle"] : null,
        bio: String(doc["bio"] ?? ""),
        image: typeof doc["image"] === "string" ? doc["image"] : null,
        specialties: Array.isArray(doc["specialties"])
          ? (doc["specialties"] as string[])
          : [],
        links:
          doc["links"] && typeof doc["links"] === "object"
            ? (doc["links"] as Record<string, string>)
            : {},
      };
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

  const profileStore = createInMemoryProfileStore(memDb);
  const app = createApp({
    clientOrigin: CLIENT_ORIGIN,
    auth,
    profileStore,
    isDbReady: () => true,
  });

  return { app, memDb };
}

async function signUp(
  app: ReturnType<typeof createApp>,
  email: string,
  name: string,
) {
  const res = await request(app)
    .post("/api/auth/sign-up/email")
    .set("Origin", CLIENT_ORIGIN)
    .send({ name, email, password: "StrongPassword!1" });
  return res.headers["set-cookie"] ?? [];
}

describe("Module 2 — Users & Author Profiles", () => {
  it("rejects unauthenticated PATCH /api/v1/me/profile", async () => {
    const { app } = createHarness();
    const res = await request(app)
      .patch("/api/v1/me/profile")
      .send({ bio: "hello" });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHORIZED");
  });

  it("updates profile and exposes safe public author DTO without private fields", async () => {
    const { app } = createHarness();
    const cookies = await signUp(app, "vex@cyberlog.sec", "K. Vex");

    const update = await request(app)
      .patch("/api/v1/me/profile")
      .set("Cookie", cookies)
      .send({
        handle: "K_Vex",
        bio: "Kernel & eBPF researcher.",
        specialties: ["eBPF", "Reverse Engineering"],
        links: { github: "https://github.com/kvex" },
      });

    expect(update.status).toBe(200);
    expect(update.body.profile.handle).toBe("k_vex");

    const pub = await request(app).get("/api/v1/authors/k_vex");
    expect(pub.status).toBe(200);
    expect(pub.body.author.name).toBe("K. Vex");
    expect(pub.body.author.handle).toBe("k_vex");
    expect(pub.body.author.email).toBeUndefined();
    expect(pub.body.author.role).toBeUndefined();
    expect(pub.body.author.isBanned).toBeUndefined();
    expect(pub.body.author.emailVerified).toBeUndefined();
  });

  it("rejects forbidden mass-assignment fields, unsafe URLs, and reserved handles", async () => {
    const { app } = createHarness();
    const cookies = await signUp(app, "alice@cyberlog.sec", "Alice");

    const escalate = await request(app)
      .patch("/api/v1/me/profile")
      .set("Cookie", cookies)
      .send({ role: "admin", emailVerified: true });
    expect(escalate.status).toBe(400);
    expect(escalate.body.code).toBe("VALIDATION_ERROR");

    const xssUrl = await request(app)
      .patch("/api/v1/me/profile")
      .set("Cookie", cookies)
      .send({ links: { website: "javascript:alert(1)" } });
    expect(xssUrl.status).toBe(400);
    expect(xssUrl.body.code).toBe("VALIDATION_ERROR");

    const reserved = await request(app)
      .patch("/api/v1/me/profile")
      .set("Cookie", cookies)
      .send({ handle: "admin" });
    expect(reserved.status).toBe(400);
    expect(reserved.body.code).toBe("VALIDATION_ERROR");
  });

  it("returns 409 HANDLE_TAKEN when another user already owns a handle", async () => {
    const { app } = createHarness();
    const aliceCookies = await signUp(app, "alice@cyberlog.sec", "Alice");
    const bobCookies = await signUp(app, "bob@cyberlog.sec", "Bob");

    const first = await request(app)
      .patch("/api/v1/me/profile")
      .set("Cookie", aliceCookies)
      .send({ handle: "redteam" });
    expect(first.status).toBe(200);

    const conflict = await request(app)
      .patch("/api/v1/me/profile")
      .set("Cookie", bobCookies)
      .send({ handle: "redteam" });
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe("HANDLE_TAKEN");
  });

  it("hides suspended authors from public lookup", async () => {
    const { app, memDb } = createHarness();
    const cookies = await signUp(app, "eve@cyberlog.sec", "Eve");

    await request(app)
      .patch("/api/v1/me/profile")
      .set("Cookie", cookies)
      .send({ handle: "eve_sec" });

    const userRecord = memDb.user[0];
    if (userRecord) userRecord["isBanned"] = true;

    const pub = await request(app).get("/api/v1/authors/eve_sec");
    expect(pub.status).toBe(404);
    expect(pub.body.code).toBe("AUTHOR_NOT_FOUND");
  });
});
