import { randomBytes } from "node:crypto";
import { deleteCachedUrl } from "../cache/index.js";
import { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { CreateLinkInput, ListLinksQuery } from "../schemas/link.js";

const linkFields = {
  id: true,
  code: true,
  targetUrl: true,
  expiresAt: true,
  createdAt: true,
  _count: { select: { clicks: true } },
} satisfies Prisma.LinkSelect;

type LinkRecord = Prisma.LinkGetPayload<{ select: typeof linkFields }>;

function toResponse({ _count, ...link }: LinkRecord, baseUrl: string) {
  return {
    ...link,
    shortUrl: new URL(link.code, baseUrl).toString(),
    clicks: _count.clicks,
  };
}

function isDuplicate(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createLink(
  userId: string,
  { url, code, expiresAt }: CreateLinkInput,
  baseUrl: string,
) {
  // a random code can collide, so retry; a custom one is the user's choice and fails immediately
  const attempts = code ? 1 : 3;

  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const link = await prisma.link.create({
        data: {
          userId,
          targetUrl: url,
          expiresAt,
          code: code ?? randomBytes(6).toString("base64url"),
        },
        select: linkFields,
      });
      return toResponse(link, baseUrl);
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
  }

  throw new AppError(409, "This code is already taken");
}

export async function listLinks(
  userId: string,
  { page, limit, search, status }: ListLinksQuery,
  baseUrl: string,
) {
  const filters: Prisma.LinkWhereInput[] = [{ userId }];
  const now = new Date();

  if (search) {
    filters.push({
      OR: [
        { code: { contains: search, mode: "insensitive" } },
        { targetUrl: { contains: search, mode: "insensitive" } },
      ],
    });
  }
  if (status === "active") {
    filters.push({ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] });
  }
  if (status === "expired") {
    filters.push({ expiresAt: { lte: now } });
  }

  const where = { AND: filters };
  const [links, total] = await Promise.all([
    prisma.link.findMany({
      where,
      select: linkFields,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.link.count({ where }),
  ]);

  return {
    data: links.map((link) => toResponse(link, baseUrl)),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

async function findOwnedLink(userId: string, id: string) {
  // someone else's link answers 404, not 403, so its existence is not revealed
  const link = await prisma.link.findFirst({ where: { id, userId }, select: linkFields });
  if (!link) throw new AppError(404, "Link not found");
  return link;
}

export async function getLink(userId: string, id: string, baseUrl: string) {
  return toResponse(await findOwnedLink(userId, id), baseUrl);
}

export async function deleteLink(userId: string, id: string) {
  const { code } = await findOwnedLink(userId, id);
  await prisma.link.delete({ where: { id } });
  await deleteCachedUrl(code);
}

export async function getLinkStats(userId: string, id: string) {
  const link = await findOwnedLink(userId, id);
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [daily, referrers, devices, last] = await Promise.all([
    prisma.$queryRaw<{ date: string; clicks: number }[]>`
      SELECT to_char("createdAt", 'YYYY-MM-DD') AS date, COUNT(*)::int AS clicks
      FROM "Click"
      WHERE "linkId" = ${id} AND "createdAt" >= ${since}
      GROUP BY 1
      ORDER BY 1`,
    prisma.click.groupBy({
      by: ["referrer"],
      where: { linkId: id },
      _count: { _all: true },
      orderBy: { _count: { id: "desc" } },
      take: 5,
    }),
    prisma.$queryRaw<{ device: string; clicks: number }[]>`
      SELECT CASE
          WHEN "userAgent" IS NULL THEN 'unknown'
          WHEN "userAgent" ~* 'bot|crawler|spider' THEN 'bot'
          WHEN "userAgent" ~* 'mobi|android' THEN 'mobile'
          ELSE 'desktop'
        END AS device,
        COUNT(*)::int AS clicks
      FROM "Click"
      WHERE "linkId" = ${id}
      GROUP BY 1
      ORDER BY 2 DESC`,
    prisma.click.findFirst({
      where: { linkId: id },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);

  return {
    totalClicks: link._count.clicks,
    lastClickAt: last?.createdAt ?? null,
    daily,
    referrers: referrers.map((row) => ({
      referrer: row.referrer ?? "direct",
      clicks: row._count._all,
    })),
    devices,
  };
}
