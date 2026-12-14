import { z } from "zod";

// these would be shadowed by the API's own routes
const RESERVED_CODES = ["health", "auth", "links", "docs"];

export const createLinkSchema = z.object({
  url: z.url({ protocol: /^https?$/ }).max(2048),
  code: z
    .string()
    .regex(/^[A-Za-z0-9_-]{3,32}$/, "Use 3-32 letters, numbers, - or _")
    .refine((code) => !RESERVED_CODES.includes(code.toLowerCase()), "This code is reserved")
    .optional(),
  expiresAt: z.iso
    .datetime({ offset: true })
    .pipe(z.coerce.date())
    .refine((date) => date.getTime() > Date.now(), "Must be in the future")
    .optional(),
});

export const listLinksSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  status: z.enum(["active", "expired"]).optional(),
});

export type CreateLinkInput = z.infer<typeof createLinkSchema>;
export type ListLinksQuery = z.infer<typeof listLinksSchema>;
