import { expect, test, type Page } from "@playwright/test";
import { DEMO_DATASET_CONTRACT } from "../src/lib/demo-dataset-contract";

const APP_DATA_STORAGE_KEY = "demo-payroll:app-data";
const SETTINGS_STORAGE_KEY = "demo-payroll:settings";
const LAST_SETTINGS_TAB_KEY = "demo-payroll:last-settings-tab";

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

test("new payroll runs survive reload and seeded data is not re-applied over them", async ({ page }) => {
  await resetBrowserState(page);
  await page.goto("/payroll-runs");

  await page.getByRole("button", { name: "New Payroll Run" }).click();
  await page.getByRole("button", { name: "Generate Run" }).click();

  await expect(page.getByRole("heading", { name: "Run Details" })).toBeVisible();
  await expect(page.getByText("Pay period Mar 01, 2026 through Mar 31, 2026")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Run Details" })).toBeVisible();
  await expect(page.getByText("Pay period Mar 01, 2026 through Mar 31, 2026")).toBeVisible();

  await page.getByRole("button", { name: "Back to List" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(
    DEMO_DATASET_CONTRACT.historicalPayrollRunCount + 1
  );
});

test("employee profile edits survive full reload", async ({ page }) => {
  await resetBrowserState(page);
  await page.goto("/employees/1");

  await page.getByRole("button", { name: "Edit Organization & Reporting" }).click();
  await page.getByRole("textbox", { name: "Department" }).fill("Client Success");
  await page.getByRole("button", { name: "Save Changes" }).click();

  await expect(page.getByText("Senior Engineer • Client Success • Senior")).toBeVisible();
  await expect(page.getByText("Department").locator("..")).toContainText("Client Success");

  await page.reload();
  await expect(page.getByText("Senior Engineer • Client Success • Senior")).toBeVisible();
  await expect(page.getByText("Department").locator("..")).toContainText("Client Success");
});

test("legacy five-person local workspace snapshots upgrade to the current demo dataset", async ({
  page,
}) => {
  const legacySnapshot = {
    version: 1,
    demoDataBootstrapped: true,
    employees: {
      "1": {
        id: "1",
        name: "Alice Johnson",
        email: "alice@example.com",
        status: "active",
        department: "Engineering",
        role: "Senior Engineer",
        startDate: "2024-03-18",
        endDate: null,
      },
      "2": {
        id: "2",
        name: "Bob Smith",
        email: "bob@example.com",
        status: "active",
        department: "Product",
        role: "Product Manager",
        startDate: "2024-07-01",
        endDate: null,
      },
      "3": {
        id: "3",
        name: "Charlie Brown",
        email: "charlie@example.com",
        status: "inactive",
        department: "Design",
        role: "UI Designer",
        startDate: "2025-01-15",
        endDate: "2025-12-20",
      },
      "4": {
        id: "4",
        name: "Diana Prince",
        email: "diana@example.com",
        status: "active",
        department: "Engineering",
        role: "Frontend Dev",
        startDate: "2026-03-10",
        endDate: null,
      },
      "5": {
        id: "5",
        name: "Ethan Hunt",
        email: "ethan@example.com",
        status: "active",
        department: "Operations",
        role: "Ops Lead",
        startDate: "2026-03-24",
        endDate: null,
      },
    },
    compProfiles: {},
    deductions: {},
    payrollRuns: {},
    payrollEntries: {},
    statutoryProfileTemplates: {},
    employeeStatutoryAssignments: {},
    auditLogs: [],
  };
  const serializedLegacySnapshot = JSON.stringify(legacySnapshot);

  await page.addInitScript(
    ([appDataKey, settingsKey, lastTabKey, payload]) => {
      window.localStorage.setItem(appDataKey, payload);
      window.localStorage.removeItem(settingsKey);
      window.localStorage.removeItem(lastTabKey);
    },
    [APP_DATA_STORAGE_KEY, SETTINGS_STORAGE_KEY, LAST_SETTINGS_TAB_KEY, serializedLegacySnapshot]
  );

  await page.goto("/employees");

  const employeeTable = page.getByTestId("employee-directory-table");
  await expect(employeeTable.locator("tbody tr")).toHaveCount(DEMO_DATASET_CONTRACT.totalEmployees);
  await expect(employeeTable.getByText("Farah Khan", { exact: true })).toBeVisible();
  await expect(employeeTable.getByText("Mason Reed", { exact: true })).toBeVisible();
  await expect(page.getByText("Showing 11 of 11 employees")).toBeVisible();
});
