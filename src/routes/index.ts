import { Router } from "express";
import { authRouter } from "./auth.js";
import { healthRouter } from "./health.js";
import { redirectRouter } from "./redirect.js";

export const router = Router();

router.use(healthRouter);
router.use("/auth", authRouter);

// keep last: "/:code" matches any single-segment path
router.use(redirectRouter);
