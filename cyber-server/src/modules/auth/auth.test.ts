import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { buildAuthOptions, type Auth } from "../../config/auth.js";
import type { EmailMessage, Mailer } from "../../config/mailer.js";
import {
  createAuthGuards,
  requireRole,
  requireVerifiedEmail,
} from "../../middleware/auth.js";
import { errorHandler } from "../../middleware/errorHandler.js";

const CLIENT_ORIGIN = "http://localhost:5173";
const BASE_URL = "http://localhost:3000";
const TEST_SECRET = "test-secret-key-at-least-32-chars-long";

interface TestHarness {
  app: ReturnType<typeof createApp>;
  auth: Auth;
  memDb: {
    user: Array<Record<string, unknown>>;
    session: Array<Record<string, unknown>>;
    account: Array<Record<string, unknown>>;
    verification: Array<Record<string, unknown>>;
  };
  sentVerification: EmailMessage[];
  sentResets: EmailMessage[];
}

function createHarness(authRateLimitMax = 100): TestHarness {
  const memDb = {
    user: [] as Array<Record<string, unknown>>,
    session: [] as Array<Record<string, unknown>>,
    account: [] as Array<Record<string, unknown>>,
    verification: [] as Array<Record<string, unknown>>,
  };
  const sentVerification: EmailMessage[] = [];
  const sentResets: EmailMessage[] = [];

  const mailer: Mailer = {
    async sendVerificationEmail(msg) {
      sentVerification.push(msg);
    },
    async sendPasswordResetEmail(msg) {
      sentResets.push(msg);
    },
  };

  const auth = betterAuth(
    buildAuthOptions(
      {
        secret: TEST_SECRET,
        baseURL: BASE_URL,
        clientOrigin: CLIENT_ORIGIN,
        nodeEnv: "test",
        mailer,
      },
      memoryAdapter(memDb),
    ),
  ) as unknown as Auth;

  const app = createApp({
    clientOrigin: CLIENT_ORIGIN,
    auth,
    isDbReady: () => true,
    authRateLimitMax,
  });

  return { app, auth, memDb, sentVerification, sentResets };
}

function extractToken(urlString: string): string {
  const url = new URL(urlString);
  const fromQuery = url.searchParams.get("token");
  if (fromQuery) return fromQuery;
  const lastSegment = url.pathname.split("/").filter(Boolean).pop();
  return lastSegment ?? "";
}

describe("Module 1 — Auth & Identity", () => {
  it("rejects role/privilege mass assignment on sign-up and triggers verification email on clean sign-up", async () => {
    const { app, memDb, sentVerification } = createHarness();

    const attempt = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({
        name: "Alice",
        email: "alice@cyberlog.sec",
        password: "StrongPassword!1",
        role: "admin",
        handle: "spoofed-admin",
        isBanned: true,
      });

    expect(attempt.status).toBe(400);
    expect(memDb.user).toHaveLength(0);
    expect(sentVerification).toHaveLength(0);

    const clean = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({
        name: "Alice",
        email: "alice@cyberlog.sec",
        password: "StrongPassword!1",
      });

    expect(clean.status).toBe(200);
    expect(clean.body.user.role).toBe("member");
    expect(clean.body.user.isBanned).toBe(false);
    expect(clean.body.user.handle).toBeUndefined();
    expect(sentVerification).toHaveLength(1);
    expect(sentVerification[0]?.to).toBe("alice@cyberlog.sec");
    expect(new URL(sentVerification[0]!.url).searchParams.get("callbackURL")).toBe(
      `${CLIENT_ORIGIN}/dashboard`,
    );
  });

  it("returns uniform error response for unknown email and wrong password", async () => {
    const { app } = createHarness();

    await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({
        name: "Alice",
        email: "alice@cyberlog.sec",
        password: "StrongPassword!1",
      });

    const wrongPass = await request(app)
      .post("/api/auth/sign-in/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({ email: "alice@cyberlog.sec", password: "WrongPassword!9" });

    const unknownEmail = await request(app)
      .post("/api/auth/sign-in/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({ email: "nobody@cyberlog.sec", password: "WrongPassword!9" });

    expect(wrongPass.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.message).toBe(wrongPass.body.message);
  });

  it("rejects missing and tampered cookies on /api/v1/auth/me", async () => {
    const { app } = createHarness();

    const missing = await request(app).get("/api/v1/auth/me");
    expect(missing.status).toBe(401);
    expect(missing.body.code).toBe("UNAUTHORIZED");

    const tampered = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", ["better-auth.session_token=forged.invalid.token"]);
    expect(tampered.status).toBe(401);
    expect(tampered.body.code).toBe("UNAUTHORIZED");
  });

  it("gates unverified users with requireVerifiedEmail and allows after verification", async () => {
    const { app, auth, sentVerification } = createHarness();

    const guardApp = express();
    const { requireAuth } = createAuthGuards(auth);
    guardApp.get("/publish", requireAuth, requireVerifiedEmail, (_req, res) => {
      res.status(200).json({ ok: true });
    });
    guardApp.use(errorHandler);

    const signUp = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({
        name: "Bob",
        email: "bob@cyberlog.sec",
        password: "StrongPassword!1",
      });

    const cookies = signUp.headers["set-cookie"] ?? [];
    const blocked = await request(guardApp).get("/publish").set("Cookie", cookies);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("EMAIL_NOT_VERIFIED");

    const verificationUrl = sentVerification[0]?.url ?? "";
    const token = extractToken(verificationUrl);
    expect(token.length).toBeGreaterThan(0);

    const verifyRes = await request(app)
      .get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
      .set("Origin", CLIENT_ORIGIN);
    expect(verifyRes.status).toBe(200);

    const verifyCookies = verifyRes.headers["set-cookie"] ?? cookies;
    const allowed = await request(guardApp)
      .get("/publish")
      .set("Cookie", verifyCookies);
    expect(allowed.status).toBe(200);
    expect(allowed.body.ok).toBe(true);
  });

  it("revokes session server-side on sign-out so replaying the old cookie fails", async () => {
    const { app } = createHarness();

    const signUp = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({
        name: "Cara",
        email: "cara@cyberlog.sec",
        password: "StrongPassword!1",
      });
    const cookies = signUp.headers["set-cookie"] ?? [];

    const beforeLogout = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookies);
    expect(beforeLogout.status).toBe(200);

    const logout = await request(app)
      .post("/api/auth/sign-out")
      .set("Origin", CLIENT_ORIGIN)
      .set("Cookie", cookies)
      .send({});
    expect(logout.status).toBe(200);

    const afterLogout = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookies);
    expect(afterLogout.status).toBe(401);
  });

  it("revokes existing sessions on password reset", async () => {
    const { app, sentResets } = createHarness();

    const signUp = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({
        name: "Dev",
        email: "dev@cyberlog.sec",
        password: "OldPassword!1",
      });
    const oldCookies = signUp.headers["set-cookie"] ?? [];

    const resetReq = await request(app)
      .post("/api/auth/request-password-reset")
      .set("Origin", CLIENT_ORIGIN)
      .send({ email: "dev@cyberlog.sec", redirectTo: `${CLIENT_ORIGIN}/login` });
    expect(resetReq.status).toBe(200);
    expect(sentResets).toHaveLength(1);

    const resetToken = extractToken(sentResets[0]?.url ?? "");
    const resetRes = await request(app)
      .post("/api/auth/reset-password")
      .set("Origin", CLIENT_ORIGIN)
      .send({ token: resetToken, newPassword: "NewStrongPassword!2" });
    expect(resetRes.status).toBe(200);

    const oldSessionRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", oldCookies);
    expect(oldSessionRes.status).toBe(401);
  });

  it("enforces role guards and blocks suspended users", async () => {
    const { app, auth, memDb } = createHarness();

    const guardApp = express();
    const { requireAuth } = createAuthGuards(auth);
    guardApp.get(
      "/mod-only",
      requireAuth,
      requireRole("moderator", "admin"),
      (_req, res) => res.status(200).json({ ok: true }),
    );
    guardApp.use(errorHandler);

    const signUp = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", CLIENT_ORIGIN)
      .send({
        name: "Eve",
        email: "eve@cyberlog.sec",
        password: "StrongPassword!1",
      });
    const cookies = signUp.headers["set-cookie"] ?? [];

    const forbidden = await request(guardApp)
      .get("/mod-only")
      .set("Cookie", cookies);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe("FORBIDDEN");

    const userRecord = memDb.user[0];
    if (userRecord) userRecord["isBanned"] = true;

    const suspended = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookies);
    expect(suspended.status).toBe(403);
    expect(suspended.body.code).toBe("ACCOUNT_SUSPENDED");
  });

  it("blocks disallowed CORS origins and rate-limits /api/auth/*", async () => {
    const { app } = createHarness(2);

    const badOrigin = await request(app)
      .get("/api/auth/get-session")
      .set("Origin", "https://evil.example");
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.body.code).toBe("CORS_FORBIDDEN");

    // First two allowed-origin requests pass the limiter (limit = 2)
    const r1 = await request(app).get("/api/auth/get-session");
    const r2 = await request(app).get("/api/auth/get-session");
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);

    const r3 = await request(app).get("/api/auth/get-session");
    expect(r3.status).toBe(429);
    expect(r3.body.code).toBe("RATE_LIMITED");
  });
});
