import { expect, test } from "@playwright/test";

test("persists settings changes and applies them across the app", async ({ page }) => {
  const shellSidebar = page.getByTestId("desktop-sidebar");
  await page.goto("/settings");
  await page.evaluate(() => {
    window.localStorage.removeItem("demo-payroll:settings");
    window.localStorage.removeItem("demo-payroll:last-settings-tab");
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Settings Workspace" })).toBeVisible();

  await page.getByTestId("settings-companyName").fill("Northstar Payroll");
  await expect(shellSidebar).toContainText("Northstar Payroll");

  await page.getByRole("button", { name: "Brand & Appearance" }).click();
  await page.getByTestId("settings-accentPalette").selectOption("emerald");
  await page.getByTestId("settings-themeMode").selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.getByRole("button", { name: "Regional & Money" }).click();
  await page.getByTestId("settings-defaultCurrency").selectOption("EUR");
  await page.getByTestId("settings-currencyDisplay").selectOption("code");
  await page.getByTestId("settings-dateFormat").selectOption("day-month-year");

  await page.getByRole("button", { name: "My Workspace" }).click();
  await page.getByTestId("settings-compactSidebar").click();
  await page.getByTestId("settings-showShortcuts").click();

  await page.getByRole("button", { name: "Payroll Defaults" }).click();
  await page.getByTestId("settings-autoComputeAfterCreate").click();
  await page.getByRole("button", { name: "Save Changes" }).first().click();

  await page.getByRole("button", { name: "Alerts & Audit" }).click();
  await page.getByTestId("settings-varianceThreshold").fill("0.30");
  await page.getByRole("button", { name: "Save Changes" }).first().click();

  await page.goto("/");
  await expect(shellSidebar).toContainText("Northstar Payroll");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByText(/EUR/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Manage Employees" })).toHaveCount(0);

  await page.goto("/settings");
  await expect(page.getByTestId("settings-varianceThreshold")).toHaveValue("0.3");
});

test("uses a curated champagne palette when light mode is active", async ({ page }) => {
  await page.goto("/settings");
  await page.evaluate(() => {
    window.localStorage.removeItem("demo-payroll:settings");
    window.localStorage.removeItem("demo-payroll:last-settings-tab");
  });
  await page.reload();

  await page.getByRole("button", { name: "Brand & Appearance" }).click();
  await page.getByTestId("settings-themeMode").selectOption("light");

  await expect(page.getByTestId("settings-accentPalette")).toBeDisabled();
  await expect(page.getByText("Light mode uses the curated champagne palette.")).toBeVisible();
});

test("keeps dark mode on the cool baseline after the champagne light-mode rebrand", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.evaluate(() => {
    window.localStorage.removeItem("demo-payroll:settings");
    window.localStorage.removeItem("demo-payroll:last-settings-tab");
  });
  await page.reload();

  await page.getByRole("button", { name: "Brand & Appearance" }).click();
  await page.getByTestId("settings-accentPalette").selectOption("indigo");
  await page.getByTestId("settings-themeMode").selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  const darkChrome = await page.evaluate(() => {
    const resetButton = document.querySelector('[data-testid="settings-reset-brand-appearance"]');
    return {
      bodyBg: window.getComputedStyle(document.body).backgroundImage,
      beforeBg: window.getComputedStyle(document.body, "::before").backgroundImage,
      resetBg: resetButton ? window.getComputedStyle(resetButton).backgroundImage : "",
    };
  });

  expect(darkChrome.bodyBg).not.toMatch(/255,\s*244,\s*224|245,\s*231,\s*200|239,\s*217,\s*184/);
  expect(darkChrome.beforeBg).not.toMatch(/245,\s*231,\s*200|229,\s*164,\s*86|217,\s*141,\s*51/);
  expect(darkChrome.resetBg).not.toMatch(/255,\s*251,\s*245|255,\s*252,\s*247/);
  expect(`${darkChrome.bodyBg} ${darkChrome.beforeBg}`).toMatch(
    /99,\s*102,\s*241|139,\s*92,\s*246|0\.545098\s+0\.360784\s+0\.964706|0\.388235\s+0\.4\s+0\.945098/
  );
});

test("clarifies that the palette preview is display-only and explains each color role", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.evaluate(() => {
    window.localStorage.removeItem("demo-payroll:settings");
    window.localStorage.removeItem("demo-payroll:last-settings-tab");
  });
  await page.reload();

  await page.getByRole("button", { name: "Brand & Appearance" }).click();

  await expect(page.getByText("Selected theme preview")).toBeVisible();
  await expect(page.getByText("Display only")).toBeVisible();
  await expect(
    page.getByText(
      "These samples show the colors currently applied to your workspace. Use the controls below to change them."
    )
  ).toBeVisible();
  await expect(
    page.getByText("Preview only - these samples are not clickable.")
  ).toBeVisible();
  await expect(page.getByText("Primary accent")).toBeVisible();
  await expect(page.getByText("Surface", { exact: true })).toBeVisible();
  await expect(page.getByText("Muted surface")).toBeVisible();
  await expect(page.getByText("Primary action sample")).toBeVisible();
  await expect(page.getByText("Secondary action sample")).toBeVisible();
});

test("fills the layout tone card with a quiet visual summary instead of leaving it sparse", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.evaluate(() => {
    window.localStorage.removeItem("demo-payroll:settings");
    window.localStorage.removeItem("demo-payroll:last-settings-tab");
  });
  await page.reload();

  await page.getByRole("button", { name: "Brand & Appearance" }).click();

  await expect(page.locator("p").filter({ hasText: /^Layout tone$/ })).toBeVisible();
  await expect(page.locator("p").filter({ hasText: /^Table density$/ })).toBeVisible();
  await expect(page.locator("p").filter({ hasText: /^Content width$/ })).toBeVisible();
  await expect(page.locator("p").filter({ hasText: /^Button emphasis$/ })).toBeVisible();
  await expect(page.locator("p").filter({ hasText: /^Comfortable rows$/ })).toBeVisible();
  await expect(page.locator("p").filter({ hasText: /^Normal frame$/ })).toBeVisible();
  await expect(page.locator("p").filter({ hasText: /^Bold glow$/ })).toBeVisible();
});

test("hides settings that do not have a live runtime consumer", async ({ page }) => {
  await page.goto("/settings");
  await page.evaluate(() => {
    window.localStorage.removeItem("demo-payroll:settings");
    window.localStorage.removeItem("demo-payroll:last-settings-tab");
  });
  await page.reload();

  await expect(page.getByTestId("settings-legalEntityName")).toHaveCount(0);
  await expect(page.getByTestId("settings-supportEmail")).toHaveCount(0);
  await expect(page.getByTestId("settings-employeeSingular")).toHaveCount(0);

  await page.getByRole("button", { name: "Brand & Appearance" }).click();
  await expect(page.getByTestId("settings-sidebarDensity")).toHaveCount(0);
  await expect(page.getByTestId("settings-statusChipIntensity")).toHaveCount(0);

  await page.getByRole("button", { name: "Regional & Money" }).click();
  await expect(page.getByTestId("settings-firstDayOfWeek")).toHaveCount(0);
});
