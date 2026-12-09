import { defineConfig } from "@playwright/test";

const APP_PORT = Number(process.env.E2E_PORT || 3210);
const MOCK_PORT = Number(process.env.MOCK_SUPABASE_PORT || 54329);

/**
 * End-to-end suite for the owner's daily jobs. Runs a *production* build
 * (the nonce'd CSP forbids eval, which `next dev` needs) against
 * e2e/mock-supabase.mjs — never a real database.
 *
 *   npm run e2e
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    viewport: { width: 1366, height: 768 },
    trace: "off",
  },
  webServer: [
    {
      command: "node e2e/serve-mock.mjs",
      url: `http://localhost:${MOCK_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      env: { MOCK_SUPABASE_PORT: String(MOCK_PORT) },
    },
    {
      command: `npx next build && npx next start -p ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}/login`,
      reuseExistingServer: !process.env.CI,
      timeout: 400_000,
      env: {
        NEXT_DIST_DIR: ".next-e2e",
        NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${MOCK_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "e2e-anon-key",
        // Any non-empty value enables messaging UI; nothing is decrypted.
        MESSAGE_ENCRYPTION_KEY: "e2e-only-not-a-real-key",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  ],
});
