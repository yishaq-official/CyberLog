import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { NewsletterSubscriberModel } from "./model.js";
import { hashNewsletterToken, type NewsletterStore } from "./routes.js";

function createInMemoryNewsletterStore() {
  const rows = new Map<
    string,
    { status: "active" | "unsubscribed"; tokenHash: string | null }
  >();

  const store: NewsletterStore = {
    async upsertActive(email, tokenHash) {
      rows.set(email, { status: "active", tokenHash });
    },
    async unsubscribeByTokenHash(tokenHash) {
      for (const [email, row] of rows.entries()) {
        if (row.tokenHash === tokenHash && row.status === "active") {
          rows.set(email, { status: "unsubscribed", tokenHash: null });
          return true;
        }
      }
      return false;
    },
  };

  return { store, rows };
}

describe("Module 6.4 — Newsletter Subscribers", () => {
  it("validates email, stores hashed token, and returns uniform duplicate responses", async () => {
    const { store, rows } = createInMemoryNewsletterStore();
    const app = createApp({
      clientOrigin: "http://localhost:5173",
      newsletterStore: store,
      isDbReady: () => true,
    });

    const bad = await request(app)
      .post("/api/v1/newsletter/subscribe")
      .send({ email: "not-an-email" });
    expect(bad.status).toBe(400);

    const first = await request(app)
      .post("/api/v1/newsletter/subscribe")
      .send({ email: "  Alice@CyberLog.Sec " });
    expect(first.status).toBe(200);
    expect(first.body.subscribed).toBe(true);
    expect(rows.has("alice@cyberlog.sec")).toBe(true);
    const storedHash = rows.get("alice@cyberlog.sec")?.tokenHash ?? "";
    expect(storedHash).toMatch(/^[a-f0-9]{64}$/);

    // Duplicate email produces exact same safe response
    const dup = await request(app)
      .post("/api/v1/newsletter/subscribe")
      .send({ email: "alice@cyberlog.sec" });
    expect(dup.status).toBe(200);
    expect(dup.body).toEqual(first.body);
  });

  it("unsubscribes once via POST token hash and rejects replayed/invalid tokens", async () => {
    const { store } = createInMemoryNewsletterStore();
    const rawToken = "A".repeat(44);
    await store.upsertActive("bob@cyberlog.sec", hashNewsletterToken(rawToken));

    const app = createApp({
      clientOrigin: "http://localhost:5173",
      newsletterStore: store,
      isDbReady: () => true,
    });

    const unsub = await request(app)
      .post("/api/v1/newsletter/unsubscribe")
      .send({ token: rawToken });
    expect(unsub.status).toBe(200);
    expect(unsub.body.subscribed).toBe(false);

    // Replaying same token fails cleanly
    const replay = await request(app)
      .post("/api/v1/newsletter/unsubscribe")
      .send({ token: rawToken });
    expect(replay.status).toBe(404);
  });

  it("defines unique email index on NewsletterSubscriberModel", () => {
    const emailPath = NewsletterSubscriberModel.schema.path("email");
    expect((emailPath.options as { unique?: boolean }).unique).toBe(true);
  });
});
