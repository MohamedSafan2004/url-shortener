import { createApp } from "./app.js";
import { closeCache, initCache } from "./cache/index.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";

initCache();

const server = createApp().listen(env.PORT, (error) => {
  if (error) throw error;
  console.log(`Server listening on port ${env.PORT}`);
});

function shutdown() {
  server.close(async () => {
    await Promise.all([prisma.$disconnect(), closeCache()]);
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
