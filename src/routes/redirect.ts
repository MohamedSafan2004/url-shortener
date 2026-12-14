import { Router, type Request } from "express";
import { getCachedUrl, setCachedUrl } from "../cache/index.js";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";

export const redirectRouter = Router();

const CODE_PATTERN = /^[A-Za-z0-9_-]{3,32}$/;

function recordClick(code: string, req: Request) {
  // not awaited: analytics must never delay or break the redirect
  prisma.click
    .create({
      data: {
        referrer: req.get("referer"),
        userAgent: req.get("user-agent"),
        link: { connect: { code } },
      },
    })
    .catch((err) => logger.error({ err }, "failed to record click"));
}

redirectRouter.get("/:code", async (req, res, next) => {
  const { code } = req.params;
  if (!CODE_PATTERN.test(code)) return next();

  const cached = await getCachedUrl(code);
  if (cached) {
    recordClick(code, req);
    res.set("X-Cache", "HIT");
    return res.redirect(302, cached);
  }

  const link = await prisma.link.findUnique({
    where: { code },
    select: { targetUrl: true, expiresAt: true },
  });
  if (!link) return next();

  const secondsLeft = link.expiresAt
    ? Math.floor((link.expiresAt.getTime() - Date.now()) / 1000)
    : Infinity;

  if (secondsLeft <= 0) {
    return res.status(410).json({ message: "This link has expired" });
  }

  // a cached entry must never outlive the link itself
  const ttl = Math.min(env.CACHE_TTL_SECONDS, secondsLeft);
  void setCachedUrl(code, link.targetUrl, ttl);

  recordClick(code, req);
  res.set("X-Cache", "MISS");
  return res.redirect(302, link.targetUrl);
});
