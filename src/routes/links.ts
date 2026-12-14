import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "../middlewares/authenticate.js";
import { createLinkSchema, listLinksSchema } from "../schemas/link.js";
import * as linkService from "../services/links.js";

export const linksRouter = Router();

const createLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (_req, res) => res.locals.userId,
  message: { message: "Link creation limit reached, try again later" },
});

linksRouter.use(authenticate);

linksRouter.post("/", createLimiter, async (req, res) => {
  const input = createLinkSchema.parse(req.body);
  res.status(201).json(await linkService.createLink(res.locals.userId, input));
});

linksRouter.get("/", async (req, res) => {
  const query = listLinksSchema.parse(req.query);
  res.json(await linkService.listLinks(res.locals.userId, query));
});

linksRouter.get("/:id", async (req, res) => {
  res.json(await linkService.getLink(res.locals.userId, req.params.id));
});

linksRouter.get("/:id/stats", async (req, res) => {
  res.json(await linkService.getLinkStats(res.locals.userId, req.params.id));
});

linksRouter.delete("/:id", async (req, res) => {
  await linkService.deleteLink(res.locals.userId, req.params.id);
  res.status(204).end();
});
