import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/url_shortener_test",
      JWT_SECRET: "test-secret-that-is-at-least-32-characters",
      CACHE_ENABLED: "false",
    },
  },
});
