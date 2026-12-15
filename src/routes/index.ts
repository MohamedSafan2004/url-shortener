import { Router } from "express";
import { authRouter } from "./auth.js";
import { docsRouter } from "./docs.js";
import { healthRouter } from "./health.js";
import { linksRouter } from "./links.js";
import { redirectRouter } from "./redirect.js";

export const router = Router();

router.use(healthRouter);
router.use("/docs", docsRouter);
router.use("/auth", authRouter);
router.use("/links", linksRouter);

// keep last: "/:code" matches any single-segment path
router.use(redirectRouter);
