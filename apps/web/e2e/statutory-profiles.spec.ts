import { expect, test, type Page } from "@playwright/test";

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

async function readSummaryCardValue(page: Page, label: string) {
  return page.locator(".surface-card, .surface-elevated").evaluateAll((cards, targetLabel) => {
    for (const card of cards) {
      const labelNode = card.querySelector(".premium-kicker");
      const valueNode = card.querySelector(".metric-value");
      if (labelNode?.textContent?.trim() === targetLabel && valueNode?.textContent) {
        return valueNode.textContent.trim();
      }
    }

    return null;
  }, label);
}

test("creates, duplicates, assigns, and archives a statutory profile while preserving payroll snapshots", async ({
  page,
}) => {
  await resetBrowserState(page);
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto("/statutory-profiles", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "Statutory Profiles", exact: true })
  ).toBeVisible();

  await page.getByRole("button", { name: "New Statutory Profile" }).click();
  await expect(page.getByLabel("Code")).toHaveValue("NEW-STATUTORY");
  await page.getByLabel("Profile Name").fill("Client Hybrid Standard");
  await page.getByLabel("Code").fill("CLIENT-STD");
  await page.getByLabel("Jurisdiction Label").fill("Client Region");
  await page.getByLabel("Status").selectOption("active");

  await page.getByRole("button", { name: "Add Rule" }).click();
  await page.getByLabel("Rule Label").nth(1).fill("Flat Health Contribution");
  await page.getByLabel("Calculation Type").nth(1).selectOption("fixed");
  await page.getByLabel("Employee Share").nth(1).fill("120");
  await page.getByLabel("Employer Share").nth(1).fill("80");

  await page.getByRole("button", { name: "Add Rule" }).click();
  await page.getByLabel("Rule Label").nth(2).fill("Graduated Income Levy");
  await page.getByLabel("Calculation Type").nth(2).selectOption("bracketed");
  await page.getByLabel("Employee Share").nth(2).fill("0");
  await page.getByLabel("Employer Share").nth(2).fill("0");
  await page.getByLabel("Up To").first().fill("3000");
  await page.getByLabel("Employee Rate").first().fill("5");
  await page.getByLabel("Employer Rate").first().fill("3");
  await page.getByRole("button", { name: "Add Bracket" }).click();
  await page.getByLabel("Employee Rate").nth(1).fill("8");
  await page.getByLabel("Employer Rate").nth(1).fill("4");

  await page.getByRole("button", { name: "Save Profile" }).click();
  await expect(page.getByRole("heading", { name: "Client Hybrid Standard" })).toBeVisible();
  await expect(
    page.getByText("Client Region · CLIENT-STD · 3 statutory rules · 0 active assignments")
  ).toBeVisible();

  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByLabel("Profile Name")).toHaveValue("Client Hybrid Standard Copy");
  await expect(
    page.getByRole("heading", { name: "Client Hybrid Standard Copy", exact: true })
  ).toBeVisible();
  await page.getByLabel("Status").selectOption("active");
  await page.getByRole("button", { name: "Save Profile" }).click();

  await page.goto("/employees/1", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Edit Statutory Profile" }).click();
  await page
    .getByLabel("Assigned Profile")
    .selectOption({ label: "Client Hybrid Standard Copy · Client Region" });
  await page.getByRole("button", { name: "Save Assignment" }).click();
  await expect(page.getByText("Assigned Profile").locator("..")).toContainText("Client Hybrid Standard Copy");
  await expect(
    page.getByText("Readiness", { exact: true }).last().locator("..")
  ).toContainText("Ready for statutory calculation");

  await page.goto("/payroll-runs", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "New Payroll Run" }).click();
  await page.getByRole("button", { name: "Generate Run" }).click();
  await expect(page.getByRole("heading", { name: "Run Details" })).toBeVisible();
  await page.getByRole("button", { name: "Compute Results" }).click();

  const runDetailTable = page.getByTestId("run-detail-table");
  await expect(runDetailTable.getByText("Employer Cost", { exact: true })).toBeVisible();
  const aliceRow = runDetailTable.getByRole("row", { name: /AJ Johnson/i });
  await expect(aliceRow).toContainText("$2,080.00");
  await expect(aliceRow).toContainText("$1,450.00");
  await expect(aliceRow).toContainText("Statutory");
  await expect(aliceRow).toContainText("Employer Share");
  await expect(await readSummaryCardValue(page, "Statutory Deductions")).not.toBe("-$0.00");

  await page.goto("/statutory-profiles", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Archive Profile" }).click();
  await expect(page.locator(".status-chip").filter({ hasText: /^archived$/i }).first()).toBeVisible();

  await page.goto("/payroll-runs", { waitUntil: "networkidle" });
  await page.locator("tbody tr").first().click();
  await expect(page.getByRole("heading", { name: "Run Details" })).toBeVisible();
  const archivedAliceRow = page.getByTestId("run-detail-table").getByRole("row", {
    name: /AJ Johnson/i,
  });
  await expect(archivedAliceRow).toContainText("$2,080.00");
  await expect(archivedAliceRow).toContainText("$1,450.00");
});
