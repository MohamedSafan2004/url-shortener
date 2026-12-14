import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();
const token = jwt.sign({}, process.env.JWT_SECRET!, { subject: "user-id" });

const create = (body: object) =>
  request(app).post("/links").set("Authorization", `Bearer ${token}`).send(body);

describe("links", () => {
  it("requires authentication", async () => {
    const res = await request(app).get("/links");

    expect(res.status).toBe(401);
  });

  it.each([
    ["url", { url: "javascript:alert(1)" }],
    ["code", { url: "https://example.com", code: "health" }],
    ["expiresAt", { url: "https://example.com", expiresAt: "2020-01-01T00:00:00Z" }],
  ])("rejects an invalid %s", async (field, body) => {
    const res = await create(body);

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty(field);
  });
});
