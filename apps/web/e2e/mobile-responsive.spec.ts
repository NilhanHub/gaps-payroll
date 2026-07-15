import { devices, expect, test, type Page } from "@playwright/test";

function stripDefaultBrowserType<T extends { defaultBrowserType?: string }>(device: T) {
  return Object.fromEntries(
    Object.entries(device).filter(([key]) => key !== "defaultBrowserType")
  ) as Omit<T, "defaultBrowserType">;
}

const IPHONE_14_PRO = stripDefaultBrowserType(devices["iPhone 14 Pro"]);
const GALAXY_S9_PLUS = stripDefaultBrowserType(devices["Galaxy S9+"]);

async function expectNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
}

async function readContentLaneMetrics(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector("main");
    const header = document.querySelector("header");
    const mobileDrawer = document.querySelector("[data-testid='mobile-nav-drawer']");
    const settingsSaveBar = document.querySelector("[data-testid='settings-save-bar-wrapper']");
    const rect = (element: Element | null) => {
      if (!element) {
        return null;
      }

      const box = element.getBoundingClientRect();
      return {
        top: box.top,
        left: box.left,
        width: box.width,
      };
    };

    return {
      scrollY: window.scrollY,
      viewportWidth: window.innerWidth,
      main: rect(main),
      header: rect(header),
      mobileDrawerPosition: mobileDrawer ? getComputedStyle(mobileDrawer).position : null,
      settingsSaveBarPosition: settingsSaveBar ? getComputedStyle(settingsSaveBar).position : null,
    };
  });
}

function expectUsableContentLane(metrics: Awaited<ReturnType<typeof readContentLaneMetrics>>) {
  expect(metrics.main).not.toBeNull();
  expect(metrics.header).not.toBeNull();

  expect(metrics.main!.left).toBeLessThanOrEqual(2);
  expect(metrics.main!.width).toBeGreaterThanOrEqual(metrics.viewportWidth - 1);
  expect(metrics.header!.left).toBeLessThanOrEqual(16);
  expect(metrics.header!.width).toBeGreaterThanOrEqual(metrics.viewportWidth - 24);
}

function expectCompactTopStart(metrics: Awaited<ReturnType<typeof readContentLaneMetrics>>) {
  expect(metrics.scrollY).toBe(0);
  expect(metrics.header).not.toBeNull();
  expect(metrics.header!.top).toBeLessThanOrEqual(32);
}

test.describe("mobile-first responsive shell", () => {
  test.use({ ...IPHONE_14_PRO });

  test("dashboard uses the full phone viewport and mobile nav works", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    const dashboardMetrics = await readContentLaneMetrics(page);
    expectUsableContentLane(dashboardMetrics);
    expectCompactTopStart(dashboardMetrics);

    const menuButton = page.getByRole("button", { name: "Open navigation menu" });
    await expect(menuButton).toBeVisible();
    await menuButton.click();

    const mobileDrawer = page.getByTestId("mobile-nav-drawer");
    await expect(mobileDrawer).toBeVisible();
    await expect(mobileDrawer.getByRole("link", { name: "Employees", exact: true })).toBeVisible();
    expect((await readContentLaneMetrics(page)).mobileDrawerPosition).toBe("fixed");
    await page.getByRole("button", { name: "Close navigation menu" }).click();
    expectUsableContentLane(await readContentLaneMetrics(page));

    await menuButton.click();
    await mobileDrawer.getByRole("link", { name: "Payroll Runs", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Payroll Runs", exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expectUsableContentLane(await readContentLaneMetrics(page));
  });
});

test.describe("mobile-first page surfaces", () => {
  test.use({ ...GALAXY_S9_PLUS });

  test("employees and payroll runs use mobile card lists on a narrow Android-sized viewport", async ({
    page,
  }) => {

    await page.goto("/employees");
    await expect(page.getByRole("heading", { name: "Employees", exact: true })).toBeVisible();
    await expect(page.getByTestId("employee-mobile-list")).toBeVisible();
    await expect(page.getByTestId("employee-directory-table")).toBeHidden();
    await expectNoHorizontalOverflow(page);
    const employeesMetrics = await readContentLaneMetrics(page);
    expectUsableContentLane(employeesMetrics);
    expectCompactTopStart(employeesMetrics);

    await page.goto("/payroll-runs");
    await expect(page.getByRole("heading", { name: "Payroll Runs", exact: true })).toBeVisible();
    await expect(page.getByTestId("run-mobile-list")).toBeVisible();
    await expect(page.getByTestId("run-list-table")).toBeHidden();
    await expectNoHorizontalOverflow(page);
    expectUsableContentLane(await readContentLaneMetrics(page));
  });

  test("detail and settings screens stack for mobile without sideways scrolling", async ({ page }) => {

    await page.goto("/employees/1");
    await expect(page.getByRole("heading", { name: "AJ Johnson", exact: true })).toBeVisible();
    await expect(page.getByTestId("employee-profile-metric-grid")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expectUsableContentLane(await readContentLaneMetrics(page));

    await page.goto("/payroll-runs/run-jan-2026");
    await expect(page.getByRole("heading", { name: "Run Details", exact: true })).toBeVisible();
    await expect(page.getByTestId("approval-bar-actions")).toBeVisible();
    await expect(page.getByTestId("run-detail-mobile-list")).toBeVisible();
    await expect(page.getByTestId("run-detail-table")).toBeHidden();
    await expectNoHorizontalOverflow(page);
    expectUsableContentLane(await readContentLaneMetrics(page));

    await page.goto("/statutory-profiles");
    await expect(page.getByRole("heading", { name: "Statutory Profiles", exact: true })).toBeVisible();
    await expect(page.getByTestId("statutory-mobile-stack")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expectUsableContentLane(await readContentLaneMetrics(page));

    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings Workspace", exact: true })).toBeVisible();
    await expect(page.getByTestId("settings-mobile-tab-strip")).toBeVisible();
    await page.getByRole("button", { name: "Payroll Defaults" }).click();
    await expect(page.getByTestId("settings-save-bar-wrapper")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    const settingsMetrics = await readContentLaneMetrics(page);
    expectUsableContentLane(settingsMetrics);
    expect(settingsMetrics.settingsSaveBarPosition).toBe("sticky");
  });
});
