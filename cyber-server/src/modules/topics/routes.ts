import { Router } from "express";
import { TopicModel } from "./model.js";
import type { TopicDto, TopicStore } from "./seedData.js";

export function createMongoTopicStore(): TopicStore {
  return {
    async listSorted(): Promise<TopicDto[]> {
      const docs = await TopicModel.find({})
        .sort({ order: 1, slug: 1 })
        .select({ _id: 0, slug: 1, name: 1, description: 1, order: 1, icon: 1 })
        .lean();

      return docs.map((doc) => ({
        slug: doc.slug,
        name: doc.name,
        description: doc.description,
        order: doc.order,
        icon: doc.icon,
      }));
    },

    async upsert(topic: TopicDto): Promise<void> {
      await TopicModel.updateOne(
        { slug: topic.slug },
        {
          $set: {
            schemaVersion: 1,
            name: topic.name,
            description: topic.description,
            order: topic.order,
            icon: topic.icon,
          },
          $setOnInsert: { slug: topic.slug },
        },
        { upsert: true },
      );
    },
  };
}

export function createTopicsRouter(topicStore: TopicStore): Router {
  const router = Router();

  router.get("/topics", async (_req, res, next) => {
    try {
      const topics = await topicStore.listSorted();
      res.status(200).json({ topics });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
