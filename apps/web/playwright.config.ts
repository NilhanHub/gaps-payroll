import { defineConfig } from "@playwright/test";
import path from "node:path";

const port = Number(process.env.PAYROLL_E2E_PORT || 3301);
const explicitBaseURL = process.env.PAYROLL_E2E_BASE_URL;
const baseURL = explicitBaseURL || `http://127.0.0.1:${port}`;
const configDir = __dirname;
const defaultBrowserArtifactsRoot = path.resolve(configDir, "..", "..", "test-results", "browser", "e2e");
const outputDir = process.env.PAYROLL_PLAYWRIGHT_OUTPUT_DIR || path.join(defaultBrowserArtifactsRoot, "run");
const reportDir = process.env.PAYROLL_PLAYWRIGHT_REPORT_DIR || path.join(defaultBrowserArtifactsRoot, "report");
const useManagedServer = process.env.PAYROLL_E2E_USE_MANAGED_SERVER === "1" || Boolean(explicitBaseURL);
const nodeCommand = process.platform === "win32" ? "node.exe" : "node";
const nextBinPath = path.join(configDir, "node_modules", "next", "dist", "bin", "next");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: {
    timeout: 10_000
  },
  reporter: [["list"], ["html", { open: "never", outputFolder: reportDir }]],
  outputDir,
  use: {
    baseURL,
    viewport: {
      width: 1440,
      height: 960
    },
    trace: "on",
    screenshot: "only-on-failure",
    video: "off"
  },
  ...(useManagedServer
    ? {}
    : {
        webServer: {
          command: `${nodeCommand} "${nextBinPath}" start --hostname 127.0.0.1 --port ${port}`,
          url: baseURL,
          cwd: process.cwd(),
          reuseExistingServer: false,
          timeout: 120_000,
        },
      }),
});
