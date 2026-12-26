import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { createTopicsRouter } from "./routes.js";
import { DEFAULT_TOPICS, seedTopics, type TopicDto, type TopicStore } from "./seedData.js";

function createInMemoryTopicStore(): TopicStore {
  const bySlug = new Map<string, TopicDto>();

  return {
    async listSorted() {
      return [...bySlug.values()].sort(
        (a, b) => a.order - b.order || a.slug.localeCompare(b.slug),
      );
    },
    async upsert(topic) {
      bySlug.set(topic.slug, { ...topic });
    },
  };
}

describe("Module 3.1 — Topics Taxonomy & Seed", () => {
  it("seeds topics idempotently without creating duplicates", async () => {
    const store = createInMemoryTopicStore();

    await seedTopics(store);
    await seedTopics(store);

    const topics = await store.listSorted();
    expect(topics).toHaveLength(DEFAULT_TOPICS.length);
    expect(topics.map((t) => t.order)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("serves sorted topics with safe public DTOs on GET /api/v1/topics", async () => {
    const store = createInMemoryTopicStore();
    await seedTopics(store);

    const app = createApp({
      clientOrigin: "http://localhost:5173",
      topicStore: store,
      isDbReady: () => true,
    });

    const res = await request(app).get("/api/v1/topics");
    expect(res.status).toBe(200);
    expect(res.body.topics).toHaveLength(DEFAULT_TOPICS.length);
    expect(res.body.topics[0]).toEqual(DEFAULT_TOPICS[0]);
    expect(res.body.topics[0]._id).toBeUndefined();
    expect(res.body.topics[0].__v).toBeUndefined();
  });

  it("exports createTopicsRouter usable standalone", () => {
    const store = createInMemoryTopicStore();
    expect(typeof createTopicsRouter(store)).toBe("function");
  });
});
