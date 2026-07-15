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

test("edits identity/contact fields and makes the updated enterprise record searchable in the directory", async ({
  page,
}) => {
  await resetBrowserState(page);
  await page.goto("/employees/1");

  await page.getByRole("button", { name: "Edit Identity & Contact" }).click();
  await page.getByRole("textbox", { name: "Employee Number" }).fill("ENG-900");
  await page.getByRole("textbox", { name: "Preferred Name" }).fill("Alicia");
  await page.getByRole("textbox", { name: "Work Email" }).fill("aj.johnson@northstarpayroll.com");
  await page.getByRole("button", { name: "Save Changes" }).click();

  await expect(page.getByRole("heading", { name: "Alicia Johnson" })).toBeVisible();
  await expect(
    page
      .getByText("Employee Number")
      .locator("..")
      .getByText("ENG-900", { exact: true })
  ).toBeVisible();
  await expect(page.getByText("aj.johnson@northstarpayroll.com")).toBeVisible();

  await page.goto("/employees");
  await page.getByRole("textbox", { name: /Search/i }).fill("ENG-900");
  await expect(page.getByRole("row", { name: /ENG-900/i })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("row", { name: /ENG-900/i })).toBeVisible();
});
