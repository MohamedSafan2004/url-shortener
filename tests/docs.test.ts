import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("docs", () => {
  it("serves Swagger UI", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.text).toContain("swagger-ui");
  });

  it("describes the request bodies", async () => {
    const res = await request(app).get("/docs/openapi.json");

    expect(res.body.paths["/links"].post.requestBody).toBeDefined();
  });
});
