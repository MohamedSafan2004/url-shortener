import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/error-handler.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { router } from "./routes/index.js";

// resolves to the project root from both src/ and dist/
const publicDir = fileURLToPath(new URL("../public", import.meta.url));

export function createApp() {
  const app = express();

  // behind the host's proxy, rate limits need the visitor's IP rather than the proxy's
  if (env.NODE_ENV === "production") app.set("trust proxy", 1);

  app.use(helmet());
  app.use(requestLogger);
  app.use(express.static(publicDir));
  app.use(express.json({ limit: "10kb" }));
  app.use(router);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
