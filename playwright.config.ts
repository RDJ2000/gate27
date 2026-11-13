import { defineConfig } from "@playwright/test";

const base = process.env.E2E_BASE_URL;
export default defineConfig({
  testDir: "e2e",
  timeout: 120000,
  use: { baseURL: base ?? "http://localhost:3100" },
  webServer: base
    ? undefined
    : {
        command: "npm run build && npx next start -p 3100",
        url: "http://localhost:3100/login",
        reuseExistingServer: true,
        timeout: 240000,
        env: {
          MONGODB_URI: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017",
          MONGODB_DB: "gate_e2e",
          APP_PASSWORD: "e2e-password",
          SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-0123",
        },
      },
});
