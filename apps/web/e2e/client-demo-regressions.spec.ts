import { expect, test, type Page } from "@playwright/test";

async function readStatCardValue(page: Page, label: string) {
  const card = page
    .locator(".interactive-tile, .surface-card, .surface-elevated")
    .filter({ has: page.getByText(label, { exact: true }) })
    .first();

  const value = await card.locator(".metric-value").textContent();
  return value?.trim() ?? null;
}

test("dashboard next payday is never rendered in the past", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const payDayLabel = await readStatCardValue(page, "Next Pay Day");
  expect(payDayLabel).not.toBeNull();

  const deltaDays = await page.evaluate((value) => {
    const payday = new Date(`${value} 12:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return Math.round((payday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  }, payDayLabel);

  expect(deltaDays).toBeGreaterThanOrEqual(0);
});

test("seeded completed payroll runs include a believable audit trail", async ({ page }) => {
  await page.goto("/payroll-runs/run-feb-2026", { waitUntil: "networkidle" });

  const auditFeed = page.locator(".audit-card");
  await expect(auditFeed).not.toContainText("No history yet");
  await expect(auditFeed.locator(".audit-item")).toHaveCount(5);
  await expect(auditFeed).toContainText("Created payroll run for period 2026-02-01 to 2026-02-28");
  await expect(auditFeed).toContainText("Generated payroll entries");
  await expect(auditFeed).toContainText("status from approved to completed");
});

test("settings hero copy stays client-safe and excludes internal delivery language", async ({ page }) => {
  await page.goto("/settings", { waitUntil: "networkidle" });

  await expect(page.getByText(/Phase 7 Productization/i)).toHaveCount(0);
  await expect(page.getByText(/roadmap/i)).toHaveCount(0);
  await expect(page.getByText(/greenlight|rereview|submission/i)).toHaveCount(0);
});
