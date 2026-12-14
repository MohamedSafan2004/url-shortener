import express from "express";
import helmet from "helmet";
import { errorHandler, notFound } from "./middlewares/error-handler.js";
import { requestLogger } from "./middlewares/request-logger.js";
import { router } from "./routes/index.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(requestLogger);
  app.use(express.json({ limit: "10kb" }));
  app.use(router);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
