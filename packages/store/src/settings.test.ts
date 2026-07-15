import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePayrollStore } from "./index";
import {
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PERSONAL_SETTINGS,
  formatDate,
  formatMoney,
  formatNextPayday,
  formatPeriod,
  formatTimestamp,
  ORGANIZATION_SETTINGS_RUNTIME_CONSUMERS,
  PERSONAL_SETTINGS_RUNTIME_CONSUMERS,
  readPersistedSettings,
  resetOrganizationSettingsTab,
  resetPersonalSettingsTab,
  resolveNextPaydayDate,
  resolveUiTokensFromSettings,
  writePersistedSettings
} from "./settings";
import type { OrganizationSettings, PersonalSettings } from "./types";

function localStorageMock() {
  const storage = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => storage.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      storage.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      storage.delete(key);
    }),
    clear: vi.fn(() => {
      storage.clear();
    })
  };
}

describe("settings foundations", () => {
  beforeEach(() => {
    usePayrollStore.setState({
      employees: {},
      compProfiles: {},
      deductions: {},
      adjustments: {},
      payrollRuns: {},
      payrollEntries: {},
      alerts: {},
      auditLogs: [],
      organizationSettings: DEFAULT_ORGANIZATION_SETTINGS,
      personalSettings: DEFAULT_PERSONAL_SETTINGS,
      appDataHydrated: false,
      settingsHydrated: false,
      demoDataBootstrapped: false,
    });
  });

  it("hydrates default organization and personal settings", () => {
    const state = usePayrollStore.getState();

    expect(state.organizationSettings.companyName).toBe("Demo Payroll");
    expect(state.organizationSettings.defaultCurrency).toBe("USD");
    expect(state.personalSettings.landingPage).toBe("dashboard");
    expect(state.personalSettings.pageTransitions).toBe(true);
  });

  it("updates organization settings and records an audit event when logging is enabled", () => {
    const store = usePayrollStore.getState();

    store.updateOrganizationSettings(
      {
        companyName: "Northstar Payroll",
        payrollPlural: "Pay Cycles"
      },
      "admin-user"
    );

    const state = usePayrollStore.getState();
    expect(state.organizationSettings.companyName).toBe("Northstar Payroll");
    expect(state.organizationSettings.payrollPlural).toBe("Pay Cycles");
    expect(state.auditLogs.at(-1)?.action).toBe("UPDATE_ORGANIZATION_SETTINGS");
    expect(state.auditLogs.at(-1)?.changeSummary).toContain("Northstar Payroll");
  });

  it("resets only the requested organization tab", () => {
    const reset = resetOrganizationSettingsTab(
      {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        companyName: "Northstar Payroll",
        themeMode: "light",
        varianceThreshold: 0.42
      },
      "organization"
    );

    expect(reset.companyName).toBe(DEFAULT_ORGANIZATION_SETTINGS.companyName);
    expect(reset.themeMode).toBe("light");
    expect(reset.varianceThreshold).toBe(0.42);
  });

  it("resets only the requested personal tab", () => {
    const reset = resetPersonalSettingsTab(
      {
        ...DEFAULT_PERSONAL_SETTINGS,
        landingPage: "payroll-runs",
        showRecentRuns: false,
        stickyTableHeaders: false
      },
      "workspace"
    );

    expect(reset.landingPage).toBe(DEFAULT_PERSONAL_SETTINGS.landingPage);
    expect(reset.showRecentRuns).toBe(DEFAULT_PERSONAL_SETTINGS.showRecentRuns);
    expect(reset.stickyTableHeaders).toBe(DEFAULT_PERSONAL_SETTINGS.stickyTableHeaders);
  });

  it("persists and reloads versioned settings", () => {
    const storage = localStorageMock();
    const payload: {
      organizationSettings: OrganizationSettings;
      personalSettings: PersonalSettings;
    } = {
      organizationSettings: {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        companyName: "Northstar Payroll",
        defaultCurrency: "EUR"
      },
      personalSettings: {
        ...DEFAULT_PERSONAL_SETTINGS,
        landingPage: "employees"
      }
    };

    writePersistedSettings(payload, storage);
    const restored = readPersistedSettings(storage);

    expect(restored?.organizationSettings.companyName).toBe("Northstar Payroll");
    expect(restored?.organizationSettings.defaultCurrency).toBe("EUR");
    expect(restored?.personalSettings.landingPage).toBe("employees");
  });

  it("ignores malformed persisted settings payloads", () => {
    const storage = localStorageMock();
    storage.setItem("demo-payroll:settings", JSON.stringify({ version: 999 }));

    expect(readPersistedSettings(storage)).toBeNull();
  });

  it("formats currency, dates, periods, and timestamps from settings", () => {
    const organizationSettings: OrganizationSettings = {
      ...DEFAULT_ORGANIZATION_SETTINGS,
      locale: "en-GB",
      defaultCurrency: "EUR",
      currencyDisplay: "code",
      dateFormat: "day-month-year",
      payPeriodLabelStyle: "compact",
      timezone: "Europe/Paris",
      auditTimeStyle: "absolute"
    };

    expect(formatMoney(12345.67, organizationSettings)).toContain("EUR");
    expect(formatDate("2026-03-16", organizationSettings)).toBe("16 Mar 2026");
    expect(formatPeriod("2026-03-01", "2026-03-31", organizationSettings)).toContain("31 Mar 2026");
    expect(formatTimestamp("2026-03-16T12:30:00.000Z", organizationSettings)).toContain("13:30");
  });

  it("computes a future-valid monthly payday before and after the anchor day", () => {
    const settings: OrganizationSettings = {
      ...DEFAULT_ORGANIZATION_SETTINGS,
      newRunCadence: "monthly",
      periodAnchorDay: 20,
    };

    expect(resolveNextPaydayDate([], settings, new Date("2026-03-17T12:00:00.000Z"))).toBe("2026-03-20");
    expect(
      resolveNextPaydayDate(
        [],
        { ...settings, periodAnchorDay: 1 },
        new Date("2026-03-17T12:00:00.000Z")
      )
    ).toBe("2026-04-01");
  });

  it("rolls a biweekly payday forward until it lands in the future", () => {
    const nextPayday = resolveNextPaydayDate(
      [{ periodEnd: "2026-02-28" }],
      {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        newRunCadence: "biweekly",
        periodAnchorDay: 1,
      },
      new Date("2026-03-17T12:00:00.000Z")
    );

    expect(nextPayday).toBe("2026-03-28");
  });

  it("formats next payday in absolute and relative modes", () => {
    const runs = [{ periodEnd: "2026-03-31" }];
    const today = new Date("2026-04-01T12:00:00.000Z");
    const absoluteSettings: OrganizationSettings = {
      ...DEFAULT_ORGANIZATION_SETTINGS,
      newRunCadence: "biweekly",
      dashboardPaydayFormat: "absolute",
    };
    const relativeSettings: OrganizationSettings = {
      ...absoluteSettings,
      dashboardPaydayFormat: "relative",
    };

    expect(formatNextPayday(runs, absoluteSettings, today)).toBe("Apr 14, 2026");
    expect(formatNextPayday(runs, relativeSettings, today)).toBe("in 13 days");
  });

  it("derives theme and layout tokens from settings", () => {
    const tokens = resolveUiTokensFromSettings(
      {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        themeMode: "light",
        accentPalette: "emerald",
        contentWidth: "wide",
        tableDensity: "compact"
      },
      {
        ...DEFAULT_PERSONAL_SETTINGS,
        compactSidebar: true,
        rowHoverEmphasis: "high"
      }
    );

    expect(tokens.theme).toBe("light");
    expect(tokens.attributes.contentWidth).toBe("wide");
    expect(tokens.attributes.tableDensity).toBe("compact");
    expect(tokens.cssVariables["--primary"]).toBeTruthy();
  });

  it("uses one curated champagne palette across all light-mode accent selections", () => {
    const emeraldTokens = resolveUiTokensFromSettings(
      {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        themeMode: "light",
        accentPalette: "emerald",
      },
      DEFAULT_PERSONAL_SETTINGS
    );
    const roseTokens = resolveUiTokensFromSettings(
      {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        themeMode: "light",
        accentPalette: "rose",
      },
      DEFAULT_PERSONAL_SETTINGS
    );

    expect(emeraldTokens.cssVariables["--primary"]).toBe("#C88A2F");
    expect(emeraldTokens.cssVariables["--primary-strong"]).toBe("#A86A1F");
    expect(emeraldTokens.cssVariables["--surface-base"]).toBe("#E6D0AA");
    expect(emeraldTokens.cssVariables["--surface-panel"]).toBe("#FFF9F0");
    expect(emeraldTokens.cssVariables["--text-primary"]).toBe("#382617");
    expect(roseTokens.cssVariables["--primary"]).toBe(emeraldTokens.cssVariables["--primary"]);
    expect(roseTokens.cssVariables["--surface-base"]).toBe(emeraldTokens.cssVariables["--surface-base"]);
  });

  it("keeps dark-mode accents distinct", () => {
    const emeraldTokens = resolveUiTokensFromSettings(
      {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        themeMode: "dark",
        accentPalette: "emerald",
      },
      DEFAULT_PERSONAL_SETTINGS
    );
    const oceanTokens = resolveUiTokensFromSettings(
      {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        themeMode: "dark",
        accentPalette: "ocean",
      },
      DEFAULT_PERSONAL_SETTINGS
    );

    expect(emeraldTokens.cssVariables["--primary"]).toBe("#34d399");
    expect(oceanTokens.cssVariables["--primary"]).toBe("#38bdf8");
    expect(oceanTokens.cssVariables["--primary"]).not.toBe(emeraldTokens.cssVariables["--primary"]);
  });

  it("does not expose settings keys that lack a real runtime consumer", () => {
    const removedKeys = [
      "legalEntityName",
      "supportEmail",
      "employeeSingular",
      "firstDayOfWeek",
      "statusChipIntensity",
      "sidebarDensity",
    ];

    for (const key of removedKeys) {
      expect(Object.hasOwn(DEFAULT_ORGANIZATION_SETTINGS, key)).toBe(false);
    }

    const tokens = resolveUiTokensFromSettings(
      DEFAULT_ORGANIZATION_SETTINGS,
      DEFAULT_PERSONAL_SETTINGS
    );

    expect("sidebarDensity" in tokens.attributes).toBe(false);
    expect("statusChipIntensity" in tokens.attributes).toBe(false);
  });

  it("declares runtime consumers for every surviving settings key", () => {
    expect(Object.keys(ORGANIZATION_SETTINGS_RUNTIME_CONSUMERS).sort()).toEqual(
      Object.keys(DEFAULT_ORGANIZATION_SETTINGS).sort()
    );
    expect(Object.keys(PERSONAL_SETTINGS_RUNTIME_CONSUMERS).sort()).toEqual(
      Object.keys(DEFAULT_PERSONAL_SETTINGS).sort()
    );

    for (const consumers of Object.values(ORGANIZATION_SETTINGS_RUNTIME_CONSUMERS)) {
      expect(consumers.length).toBeGreaterThan(0);
    }

    for (const consumers of Object.values(PERSONAL_SETTINGS_RUNTIME_CONSUMERS)) {
      expect(consumers.length).toBeGreaterThan(0);
    }
  });
});
