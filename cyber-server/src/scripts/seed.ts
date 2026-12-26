import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { createMongoTopicStore } from "../modules/topics/routes.js";
import { seedTopics } from "../modules/topics/seedData.js";

async function runSeed(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);

  try {
    const topicStore = createMongoTopicStore();
    const count = await seedTopics(topicStore);
    console.log(`[seed] upserted ${count} topics`);
  } finally {
    await disconnectDatabase();
  }
}

runSeed().catch((err: unknown) => {
  console.error("[seed] failed:", err);
  process.exit(1);
});
