import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const port = 3100;
const preinstalled = "/opt/pw-browsers/chromium"; // cloud sessions; elsewhere: npx playwright install chromium
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, launchOptions: existsSync(preinstalled) ? { executablePath: preinstalled } : {} },
  // Tests the production build. Run "npm run build" first.
  webServer: { command: `npx next start -p ${port}`, url: `http://localhost:${port}/en`, reuseExistingServer: false },
});
