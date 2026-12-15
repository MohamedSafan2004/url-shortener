import { z } from "zod";
import { loginSchema, registerSchema } from "../schemas/auth.js";
import { createLinkSchema, listLinksSchema } from "../schemas/link.js";

// request shapes come from the same schemas that validate them, so the docs cannot drift
const toSchema = (schema: z.ZodType) => z.toJSONSchema(schema, { io: "input" });

const jsonBody = (schema: z.ZodType, example: object) => ({
  required: true,
  content: { "application/json": { schema: toSchema(schema), example } },
});

const queryParams = (schema: z.ZodObject) => {
  const { properties = {} } = toSchema(schema);
  return Object.entries(properties).map(([name, property]) => ({
    name,
    in: "query",
    schema: property,
  }));
};

const pathParam = (name: string) => ({
  name,
  in: "path",
  required: true,
  schema: { type: "string" },
});

const secured = [{ bearerAuth: [] }];

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "URL Shortener & Analytics API",
    version: "1.0.0",
    description:
      "Register or log in, copy the token, press **Authorize**, then create and track short links.",
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Create an account",
        requestBody: jsonBody(registerSchema, { email: "demo@example.com", password: "secret123" }),
        responses: {
          201: { description: "User and token" },
          400: { description: "Validation failed" },
          409: { description: "Email already registered" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in",
        requestBody: jsonBody(loginSchema, { email: "demo@example.com", password: "secret123" }),
        responses: {
          200: { description: "User and token" },
          401: { description: "Invalid email or password" },
        },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Current user",
        security: secured,
        responses: { 200: { description: "User" }, 401: { description: "Unauthorized" } },
      },
    },
    "/links": {
      post: {
        tags: ["Links"],
        summary: "Create a short link",
        security: secured,
        requestBody: jsonBody(createLinkSchema, {
          url: "https://github.com",
          code: "my-github",
          expiresAt: "2030-01-01T00:00:00Z",
        }),
        responses: {
          201: { description: "Created link" },
          400: { description: "Validation failed" },
          409: { description: "Code already taken" },
          429: { description: "Rate limit reached" },
        },
      },
      get: {
        tags: ["Links"],
        summary: "List your links",
        security: secured,
        parameters: queryParams(listLinksSchema),
        responses: { 200: { description: "Paginated links" } },
      },
    },
    "/links/{id}": {
      get: {
        tags: ["Links"],
        summary: "Get a link",
        security: secured,
        parameters: [pathParam("id")],
        responses: { 200: { description: "Link" }, 404: { description: "Link not found" } },
      },
      delete: {
        tags: ["Links"],
        summary: "Delete a link",
        security: secured,
        parameters: [pathParam("id")],
        responses: { 204: { description: "Deleted" }, 404: { description: "Link not found" } },
      },
    },
    "/links/{id}/stats": {
      get: {
        tags: ["Analytics"],
        summary: "Clicks by day, referrer and device",
        security: secured,
        parameters: [pathParam("id")],
        responses: { 200: { description: "Statistics" }, 404: { description: "Link not found" } },
      },
    },
    "/{code}": {
      get: {
        tags: ["Redirect"],
        summary: "Follow a short link",
        description: "Open this URL directly in the browser; Swagger cannot follow redirects.",
        parameters: [pathParam("code")],
        responses: {
          302: { description: "Redirect to the original URL" },
          404: { description: "Unknown code" },
          410: { description: "Link expired" },
        },
      },
    },
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Health check",
        responses: { 200: { description: "Service is up" } },
      },
    },
  },
};
