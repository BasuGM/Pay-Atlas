import { defineConfig, devices } from "@playwright/test";
import { sitePath } from "./lib/site-path";

const baseURL = process.env.PAYATLAS_TEST_URL ?? `http://127.0.0.1:${process.env.PAYATLAS_PORT ?? 4173}`;
const channel = process.env.PAYATLAS_TEST_BROWSER;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  timeout: 35_000,
  reporter: "list",
  use: { baseURL, channel, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 970 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.PAYATLAS_TEST_URL ? undefined : {
    command: "npm run serve",
    url: new URL(sitePath("/"), baseURL).href,
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
});
