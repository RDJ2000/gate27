import { defineConfig } from "@playwright/test";

/**
 * Local run: starts a throwaway in-memory MongoDB (port 27018) and a production build of the app (port 3100),
 * with its own database, so the test never touches real data.
 * Live smoke run: set E2E_BASE_URL (and APP_PASSWORD) to point it at a deployed site instead; no servers are started.
 */
const base = process.env.E2E_BASE_URL;
const PASSWORD = process.env.APP_PASSWORD ?? "e2e-password";

export default defineConfig({
  testDir: "e2e",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: base ?? "http://localhost:3100", trace: "retain-on-failure" },
  metadata: { password: PASSWORD },
  webServer: base
    ? undefined
    : [
        { command: "npx tsx scripts/dev-mongo.mts", port: 27018, reuseExistingServer: false, timeout: 120_000 },
        {
          command: "npm run build && npx next start -p 3100",
          url: "http://localhost:3100/login",
          reuseExistingServer: false,
          timeout: 300_000,
          env: {
            MONGODB_URI: "mongodb://127.0.0.1:27018",
            MONGODB_DB: "gate_e2e",
            APP_PASSWORD: PASSWORD,
            SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-0123456789",
          },
        },
      ],
});
