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

async function expectDrawerFooterReachable(page: Page, footerActionLabel: string) {
  const drawer = page.locator(".sheet-content");
  await expect(drawer).toBeVisible();

  const scrollBody = drawer.getByTestId("sheet-scroll-body");
  await expect(scrollBody).toBeVisible();

  const footerAction = drawer.getByRole("button", { name: footerActionLabel, exact: true });
  await expect(footerAction).toBeVisible();

  const before = await footerAction.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      top: rect.top,
      bottom: rect.bottom,
      viewportHeight: window.innerHeight,
    };
  });

  const scrollMetrics = await scrollBody.evaluate((element) => {
    const container = element as HTMLElement;
    return {
      scrollHeight: container.scrollHeight,
      clientHeight: container.clientHeight,
      overflowY: getComputedStyle(container).overflowY,
    };
  });

  expect(["auto", "scroll"].includes(scrollMetrics.overflowY)).toBeTruthy();

  if (scrollMetrics.scrollHeight > scrollMetrics.clientHeight) {
    await scrollBody.evaluate((element) => {
      const container = element as HTMLElement;
      container.scrollTop = container.scrollHeight;
    });

    await expect
      .poll(async () =>
        scrollBody.evaluate((element) => {
          const container = element as HTMLElement;
          return container.scrollTop;
        })
      )
      .toBeGreaterThan(0);
  }

  await expect
    .poll(async () =>
      footerAction.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return Number(rect.top >= 0 && rect.bottom <= window.innerHeight);
      })
    )
    .toBe(1);

  expect(before.bottom <= before.viewportHeight).toBeTruthy();
}

async function expectModalFooterReachable(page: Page, footerActionLabel: string) {
  const modal = page.locator(".modal-content");
  await expect(modal).toBeVisible();

  const footerAction = modal.getByRole("button", { name: footerActionLabel, exact: true });
  await expect(footerAction).toBeVisible();

  await expect
    .poll(async () =>
      footerAction.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return Number(rect.top >= 0 && rect.bottom <= window.innerHeight);
      })
    )
    .toBe(1);
}

test.describe("mobile drawer shells", () => {
  test.describe("iPhone 14 Pro", () => {
    test.use({ ...IPHONE_14_PRO });

    test("reaches the end of the add employee drawer", async ({ page }) => {
      await page.goto("/employees");
      await expect(page.getByRole("heading", { name: "Employees", exact: true })).toBeVisible();
      await expect(page.getByTestId("employee-mobile-list")).toBeVisible();
      await expectNoHorizontalOverflow(page);

      await page.getByRole("button", { name: "Add Employee", exact: true }).click();
      await expectDrawerFooterReachable(page, "Create Employee");
      await expectNoHorizontalOverflow(page);
    });

    test("reaches the end of the employee section drawer", async ({ page }) => {
      await page.goto("/employees/1");
      await page.getByRole("button", { name: "Edit Identity & Contact", exact: true }).click();
      await expectDrawerFooterReachable(page, "Save Changes");
      await expectNoHorizontalOverflow(page);
    });

    test("reaches the end of the compensation drawer", async ({ page }) => {
      await page.goto("/employees/1");
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await expectDrawerFooterReachable(page, "Save Changes");
      await expectNoHorizontalOverflow(page);
    });

    test("keeps the centered payroll modal usable on mobile", async ({ page }) => {
      await page.goto("/payroll-runs");
      await page.getByRole("button", { name: "New Payroll Run", exact: true }).click();
      await expectModalFooterReachable(page, "Generate Run");
      await expectNoHorizontalOverflow(page);
    });
  });

  test.describe("Galaxy S9+", () => {
    test.use({ ...GALAXY_S9_PLUS });

    test("reaches the end of the deduction drawer", async ({ page }) => {
      await page.goto("/employees/1");
      await page.getByRole("button", { name: "Add New", exact: true }).click();
      await expectDrawerFooterReachable(page, "Add Deduction");
      await expectNoHorizontalOverflow(page);
    });

    test("reaches the end of the statutory assignment drawer", async ({ page }) => {
      await page.goto("/employees/1");
      await page.getByRole("button", { name: "Edit Statutory Profile", exact: true }).click();
      await expectDrawerFooterReachable(page, "Save Assignment");
      await expectNoHorizontalOverflow(page);
    });
  });
});
