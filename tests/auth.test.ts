import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("auth", () => {
  it("rejects invalid registration data", async () => {
    const res = await request(app).post("/auth/register").send({ email: "nope", password: "123" });

    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty("email");
    expect(res.body.errors).toHaveProperty("password");
  });

  it("requires a token", async () => {
    const res = await request(app).get("/auth/me");

    expect(res.status).toBe(401);
  });

  it("rejects a forged token", async () => {
    const res = await request(app).get("/auth/me").set("Authorization", "Bearer not-a-token");

    expect(res.status).toBe(401);
  });
});
