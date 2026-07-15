import { expect, test, type Page } from "@playwright/test";
import { DEMO_DATASET_CONTRACT } from "../src/lib/demo-dataset-contract";

const APP_DATA_STORAGE_KEY = "demo-payroll:app-data";
const SETTINGS_STORAGE_KEY = "demo-payroll:settings";
const LAST_SETTINGS_TAB_KEY = "demo-payroll:last-settings-tab";

function buildAccessibleDateLabel(isoValue: string) {
  const target = new Date(`${isoValue}T12:00:00Z`);

  return {
    ariaLabel: new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }).format(target),
  };
}

async function resetBrowserState(page: Page) {
  await page.goto("/");
  await page.evaluate(
    (keys: string[]) => {
      const [appDataKey, settingsKey, lastTabKey] = keys;
      window.localStorage.removeItem(appDataKey);
      window.localStorage.removeItem(settingsKey);
      window.localStorage.removeItem(lastTabKey);
    },
    [APP_DATA_STORAGE_KEY, SETTINGS_STORAGE_KEY, LAST_SETTINGS_TAB_KEY]
  );
}

test("uses a custom calendar popover for new payroll run dates", async ({ page }) => {
  await resetBrowserState(page);
  await page.goto("/payroll-runs");
  await page.getByRole("button", { name: "New Payroll Run" }).click();

  await expect(page.locator('input[type="date"]')).toHaveCount(0);
  const initialStart = await page.locator("#periodStart").inputValue();
  const targetDate = new Date(`${initialStart}T12:00:00Z`);
  targetDate.setUTCDate(targetDate.getUTCDate() + 1);
  const targetIso = targetDate.toISOString().slice(0, 10);
  const targetLabel = buildAccessibleDateLabel(targetIso);

  const startField = page.getByRole("button", { name: /Period Start/i });
  await startField.click();

  const picker = page.locator(".date-picker-popover");
  await expect(picker).toBeVisible();

  await page.getByRole("button", { name: targetLabel.ariaLabel }).click();

  await expect(page.locator("#periodStart")).toHaveValue(targetIso);
  await expect(picker).toBeHidden();
});

test("completes a payroll run through the full lifecycle", async ({ page }) => {
  await resetBrowserState(page);
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto("/payroll-runs");
  await expect(page.getByRole("heading", { name: "Payroll Runs", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "New Payroll Run" }).click();
  await expect(page.getByRole("heading", { name: "Create New Payroll Run" })).toBeVisible();
  await expect(page.locator("#periodStart")).not.toHaveValue("");
  await expect(page.locator("#periodEnd")).not.toHaveValue("");
  await page.getByRole("button", { name: "Generate Run" }).click();
  await expect(page).toHaveURL(/\/payroll-runs\/.+/);

  await expect(page.getByRole("heading", { name: "Run Details" })).toBeVisible();
  await page.getByRole("button", { name: "Compute Results" }).click();
  const runDetailTable = page.getByTestId("run-detail-table");
  await expect(runDetailTable.locator("tbody tr")).toHaveCount(
    DEMO_DATASET_CONTRACT.defaultMarchPayrollEntryCount
  );
  await expect(runDetailTable.getByText("AJ Johnson", { exact: true })).toBeVisible();
  await expect(runDetailTable.getByText("Bob Smith", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Submit for Review" }).click();
  await expect(page.getByText("Review in Progress")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve & Lock" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Compute Results" })).toHaveCount(0);

  await page.getByRole("button", { name: "Approve & Lock" }).click();
  await expect(page.getByText("Run Approved")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark Completed" })).toBeVisible();

  await page.getByRole("button", { name: "Mark Completed" }).click();
  await expect(page.getByText("Run Completed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark Completed" })).toHaveCount(0);

  const auditFeed = page.locator(".audit-card");
  await expect(auditFeed).toContainText("Updated payroll run");
  const summaries = await auditFeed.locator(".audit-summary").allTextContents();

  expect(summaries[0]).toContain("status from approved to completed");
  expect(summaries[1]).toContain("status from review to approved");
  expect(summaries[2]).toContain("status from draft to review");
  expect(summaries[3]).toContain("Generated payroll entries");
  expect(summaries[4]).toContain("Created payroll run for period");
});
