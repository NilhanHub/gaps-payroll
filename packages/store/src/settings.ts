import type {
  OrganizationSettings,
  OrganizationSettingsTab,
  PayrollRun,
  PersistedSettingsPayload,
  PersonalSettings,
  PersonalSettingsTab,
  SeverityLevel,
} from "./types";

export const SETTINGS_STORAGE_KEY = "demo-payroll:settings";
export const SETTINGS_SCHEMA_VERSION = 1;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const DEFAULT_ORGANIZATION_SETTINGS: OrganizationSettings = {
  companyName: "Demo Payroll",
  workspaceLabel: "Organization",
  environmentLabel: "Production workspace",
  adminDisplayName: "James Smith",
  adminRoleLabel: "Admin",
  employeePlural: "Employees",
  payrollSingular: "Payroll Run",
  payrollPlural: "Payroll Runs",
  dashboardWelcomeCopy: "Keep payroll moving with a clean operational cockpit.",
  logoMode: "wordmark",
  logoSource: "DP",
  themeMode: "dark",
  accentPalette: "indigo",
  surfaceContrast: "balanced",
  cardChrome: "solid",
  radiusScale: "rounded",
  contentWidth: "normal",
  tableDensity: "comfortable",
  motionLevel: "full",
  backgroundOrnaments: "on",
  buttonEmphasis: "bold",
  locale: "en-US",
  timezone: "America/New_York",
  defaultCurrency: "USD",
  currencyDisplay: "symbol",
  dateFormat: "month-day-year",
  payPeriodLabelStyle: "verbose",
  numberGrouping: "grouped",
  moneyDecimals: 2,
  negativeNumberFormat: "minus",
  monthStyle: "short",
  dashboardPaydayFormat: "absolute",
  defaultPayFrequency: "monthly",
  defaultCompCurrency: "USD",
  salaryInputStep: 500,
  newRunCadence: "monthly",
  periodAnchorDay: 1,
  autoOpenNewRunAfterCreate: true,
  autoComputeAfterCreate: false,
  draftRecomputePolicy: "replace",
  autoApplyPendingOneTimeDeductions: true,
  employeeInclusionRule: "include-overlap",
  grossRoundingPrecision: 2,
  deductionRoundingPrecision: 2,
  confirmCompute: true,
  confirmSubmit: true,
  confirmApprove: true,
  confirmComplete: true,
  requireEntriesBeforeSubmit: true,
  autoCompleteOnApprove: false,
  showAlertsPanel: true,
  showAuditPanel: true,
  sidePanelOrder: "alerts-first",
  stickyApprovalBar: true,
  showLockBadges: true,
  auditActorLabel: "Payroll Ops",
  enableMissingCompAlerts: true,
  enableUnusualVarianceAlerts: true,
  enableMissingStatutoryAlerts: true,
  enableIncompleteStatutoryAlerts: true,
  varianceThreshold: 0.2,
  missingCompSeverity: "critical",
  unusualVarianceSeverity: "warning",
  statutoryAlertSeverity: "warning",
  showDashboardAlerts: true,
  showRunDetailAlerts: true,
  criticalAlertsFirst: true,
  auditTimeStyle: "absolute",
  auditSummaryStyle: "verbose",
  logSettingsChanges: true,
  showAuditActorChip: true,
};

export const DEFAULT_PERSONAL_SETTINGS: PersonalSettings = {
  landingPage: "dashboard",
  rememberLastSettingsTab: true,
  compactSidebar: false,
  showDashboardStats: true,
  showRecentRuns: true,
  showShortcuts: true,
  defaultAlertsCollapsed: false,
  defaultAuditCollapsed: false,
  stickyTableHeaders: true,
  breadcrumbDepth: 2,
  pageTransitions: true,
  rowHoverEmphasis: "subtle",
};

const ORGANIZATION_TAB_KEYS: Record<OrganizationSettingsTab, (keyof OrganizationSettings)[]> = {
  organization: [
    "companyName",
    "workspaceLabel",
    "environmentLabel",
    "adminDisplayName",
    "adminRoleLabel",
    "employeePlural",
    "payrollSingular",
    "payrollPlural",
    "dashboardWelcomeCopy",
    "logoMode",
    "logoSource",
  ],
  "brand-appearance": [
    "themeMode",
    "accentPalette",
    "surfaceContrast",
    "cardChrome",
    "radiusScale",
    "contentWidth",
    "tableDensity",
    "motionLevel",
    "backgroundOrnaments",
    "buttonEmphasis",
  ],
  "regional-money": [
    "locale",
    "timezone",
    "defaultCurrency",
    "currencyDisplay",
    "dateFormat",
    "payPeriodLabelStyle",
    "numberGrouping",
    "moneyDecimals",
    "negativeNumberFormat",
    "monthStyle",
    "dashboardPaydayFormat",
  ],
  "payroll-defaults": [
    "defaultPayFrequency",
    "defaultCompCurrency",
    "salaryInputStep",
    "newRunCadence",
    "periodAnchorDay",
    "autoOpenNewRunAfterCreate",
    "autoComputeAfterCreate",
    "draftRecomputePolicy",
    "autoApplyPendingOneTimeDeductions",
    "employeeInclusionRule",
    "grossRoundingPrecision",
    "deductionRoundingPrecision",
  ],
  "workflow-approvals": [
    "confirmCompute",
    "confirmSubmit",
    "confirmApprove",
    "confirmComplete",
    "requireEntriesBeforeSubmit",
    "autoCompleteOnApprove",
    "showAlertsPanel",
    "showAuditPanel",
    "sidePanelOrder",
    "stickyApprovalBar",
    "showLockBadges",
    "auditActorLabel",
  ],
  "alerts-audit": [
    "enableMissingCompAlerts",
    "enableUnusualVarianceAlerts",
    "enableMissingStatutoryAlerts",
    "enableIncompleteStatutoryAlerts",
    "varianceThreshold",
    "missingCompSeverity",
    "unusualVarianceSeverity",
    "statutoryAlertSeverity",
    "showDashboardAlerts",
    "showRunDetailAlerts",
    "criticalAlertsFirst",
    "auditTimeStyle",
    "auditSummaryStyle",
    "logSettingsChanges",
    "showAuditActorChip",
  ],
};

const PERSONAL_TAB_KEYS: Record<PersonalSettingsTab, (keyof PersonalSettings)[]> = {
  workspace: [
    "landingPage",
    "rememberLastSettingsTab",
    "compactSidebar",
    "showDashboardStats",
    "showRecentRuns",
    "showShortcuts",
    "defaultAlertsCollapsed",
    "defaultAuditCollapsed",
    "stickyTableHeaders",
    "breadcrumbDepth",
    "pageTransitions",
    "rowHoverEmphasis",
  ],
};

const ORGANIZATION_SETTINGS_KEYS = Object.freeze(
  Object.keys(DEFAULT_ORGANIZATION_SETTINGS) as (keyof OrganizationSettings)[]
);
const PERSONAL_SETTINGS_KEYS = Object.freeze(
  Object.keys(DEFAULT_PERSONAL_SETTINGS) as (keyof PersonalSettings)[]
);

export const ORGANIZATION_SETTINGS_RUNTIME_CONSUMERS: Record<
  keyof OrganizationSettings,
  readonly string[]
> = {
  companyName: ["DashboardShell brand", "document title", "settings overview"],
  workspaceLabel: ["DashboardShell breadcrumbs", "document title", "settings overview"],
  environmentLabel: ["DashboardShell environment badge", "settings overview"],
  adminDisplayName: ["DashboardShell identity block", "settings overview"],
  adminRoleLabel: ["DashboardShell identity block", "settings overview"],
  employeePlural: ["sidebar navigation", "employees page", "settings overview"],
  payrollSingular: ["payroll CTAs", "settings copy"],
  payrollPlural: ["sidebar navigation", "payroll pages", "settings overview"],
  dashboardWelcomeCopy: ["dashboard hero"],
  logoMode: ["DashboardShell brand rendering"],
  logoSource: ["DashboardShell brand rendering"],
  themeMode: ["ThemeContext html theme attribute", "global theme tokens"],
  accentPalette: ["ThemeContext CSS variables", "button styling", "highlight styling"],
  surfaceContrast: ["surface token generation", "global CSS surfaces"],
  cardChrome: ["surface token generation", "global CSS card chrome"],
  radiusScale: ["global CSS radius tokens"],
  contentWidth: ["DashboardShell layout width", "settings layout width"],
  tableDensity: ["RunList row density", "RunDetailGrid row density"],
  motionLevel: ["global CSS motion reduction"],
  backgroundOrnaments: ["global background ornament CSS"],
  buttonEmphasis: ["shared primary button styling"],
  locale: ["money formatting", "date formatting", "timestamp formatting"],
  timezone: ["audit timestamp formatting"],
  defaultCurrency: ["money formatting", "dashboard totals", "run totals"],
  currencyDisplay: ["money formatting"],
  dateFormat: ["shared date formatting"],
  payPeriodLabelStyle: ["shared period formatting"],
  numberGrouping: ["money formatting"],
  moneyDecimals: ["money formatting"],
  negativeNumberFormat: ["money formatting"],
  monthStyle: ["date formatting", "timestamp formatting"],
  dashboardPaydayFormat: ["dashboard next-payday card"],
  defaultPayFrequency: ["comp fallback", "payroll generation fallback"],
  defaultCompCurrency: ["comp profile fallback"],
  salaryInputStep: ["CompDrawer salary input"],
  newRunCadence: ["NewRunModal default period window"],
  periodAnchorDay: ["NewRunModal default period window", "dashboard payday logic"],
  autoOpenNewRunAfterCreate: ["payroll-runs page create flow"],
  autoComputeAfterCreate: ["payroll-runs page create flow"],
  draftRecomputePolicy: ["run-detail compute guard"],
  autoApplyPendingOneTimeDeductions: ["payroll entry generation"],
  employeeInclusionRule: ["employee run eligibility"],
  grossRoundingPrecision: ["gross pay rounding"],
  deductionRoundingPrecision: ["deduction rounding"],
  confirmCompute: ["run-detail confirmation flow"],
  confirmSubmit: ["run-detail confirmation flow"],
  confirmApprove: ["run-detail confirmation flow"],
  confirmComplete: ["run-detail confirmation flow"],
  requireEntriesBeforeSubmit: ["run-detail submit guard"],
  autoCompleteOnApprove: ["run-detail approval flow"],
  showAlertsPanel: ["run-detail panel visibility"],
  showAuditPanel: ["run-detail panel visibility"],
  sidePanelOrder: ["run-detail panel ordering"],
  stickyApprovalBar: ["run-detail approval bar layout"],
  showLockBadges: ["RunDetailGrid lock badge visibility"],
  auditActorLabel: ["AuditFeed actor label"],
  enableMissingCompAlerts: ["dashboard alerts", "run-detail alerts"],
  enableUnusualVarianceAlerts: ["dashboard alerts", "run-detail alerts"],
  enableMissingStatutoryAlerts: ["dashboard alerts", "run-detail alerts", "statutory readiness alerts"],
  enableIncompleteStatutoryAlerts: ["dashboard alerts", "run-detail alerts", "statutory readiness alerts"],
  varianceThreshold: ["variance alert policy"],
  missingCompSeverity: ["missing comp alert severity"],
  unusualVarianceSeverity: ["variance alert severity"],
  statutoryAlertSeverity: ["statutory setup alert severity"],
  showDashboardAlerts: ["dashboard alerts card visibility"],
  showRunDetailAlerts: ["run-detail alerts visibility"],
  criticalAlertsFirst: ["alert sorting"],
  auditTimeStyle: ["AuditFeed timestamp formatting"],
  auditSummaryStyle: ["AuditFeed summary rendering"],
  logSettingsChanges: ["settings audit event logging"],
  showAuditActorChip: ["AuditFeed actor chip visibility"],
};

export const PERSONAL_SETTINGS_RUNTIME_CONSUMERS: Record<
  keyof PersonalSettings,
  readonly string[]
> = {
  landingPage: ["shell home target", "statutory profiles route"],
  rememberLastSettingsTab: ["settings page tab persistence"],
  compactSidebar: ["DashboardShell compact mode"],
  showDashboardStats: ["dashboard stats section visibility"],
  showRecentRuns: ["dashboard recent runs visibility"],
  showShortcuts: ["dashboard shortcuts visibility"],
  defaultAlertsCollapsed: ["run-detail alerts details default state"],
  defaultAuditCollapsed: ["run-detail audit details default state"],
  stickyTableHeaders: ["RunList sticky headers", "RunDetailGrid sticky headers"],
  breadcrumbDepth: ["DashboardShell breadcrumb rendering"],
  pageTransitions: ["global CSS animation toggle"],
  rowHoverEmphasis: ["global table hover styling"],
};

function sanitizeSettings<T extends object>(
  defaults: T,
  source: Partial<T> | undefined,
  keys: readonly (keyof T)[]
): T {
  const sanitized = { ...defaults } as T;
  const mutableSanitized = sanitized as Record<keyof T, unknown>;

  if (!source) {
    return sanitized;
  }

  for (const key of keys) {
    if (source[key] !== undefined) {
      mutableSanitized[key] = source[key] as unknown;
    }
  }

  return sanitized;
}

function getBrowserStorage(): StorageLike | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage;
}

function parseDateOnly(value: string) {
  return new Date(`${value}T12:00:00.000Z`);
}

function startOfUtcDay(value: Date) {
  return new Date(
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), 12, 0, 0, 0)
  );
}

function addUtcDays(value: Date, days: number) {
  const next = new Date(value);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function setUtcAnchorDay(value: Date, anchorDay: number) {
  const year = value.getUTCFullYear();
  const month = value.getUTCMonth();
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(anchorDay, lastDayOfMonth), 12, 0, 0, 0));
}

function formatRelativeTimestamp(value: string, locale: string) {
  const timestamp = new Date(value).getTime();
  const diffMs = timestamp - Date.now();
  const diffMinutes = Math.round(diffMs / (1000 * 60));

  if (Math.abs(diffMinutes) < 60) {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(diffMinutes, "minute");
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(diffHours, "hour");
  }

  const diffDays = Math.round(diffHours / 24);
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(diffDays, "day");
}

function getAccentTokens(
  palette: OrganizationSettings["accentPalette"],
  theme: OrganizationSettings["themeMode"]
) {
  if (theme === "light") {
    return {
      primary: "#C88A2F",
      primaryStrong: "#A86A1F",
      primaryGlow: "rgba(200, 138, 47, 0.34)",
    };
  }

  switch (palette) {
    case "emerald":
      return {
        primary: "#34d399",
        primaryStrong: "#059669",
        primaryGlow: "rgba(16, 185, 129, 0.35)",
      };
    case "amber":
      return {
        primary: "#fbbf24",
        primaryStrong: "#d97706",
        primaryGlow: "rgba(245, 158, 11, 0.35)",
      };
    case "rose":
      return {
        primary: "#fb7185",
        primaryStrong: "#e11d48",
        primaryGlow: "rgba(244, 63, 94, 0.35)",
      };
    case "ocean":
      return {
        primary: "#38bdf8",
        primaryStrong: "#0284c7",
        primaryGlow: "rgba(14, 165, 233, 0.35)",
      };
    default:
      return {
        primary: "#8b5cf6",
        primaryStrong: "#6366f1",
        primaryGlow: "rgba(99, 102, 241, 0.35)",
      };
  }
}

function getSurfaceTokens(settings: OrganizationSettings) {
  const contrast = settings.surfaceContrast;
  const theme = settings.themeMode;
  const glassAlpha = settings.cardChrome === "glass" ? 0.78 : settings.cardChrome === "outline" ? 0.92 : 1;

  if (theme === "light") {
    return {
      background:
        contrast === "soft"
          ? "#F5E7C8"
          : contrast === "strong"
            ? "#E6D0AA"
            : "#E6D0AA",
      panel:
        settings.cardChrome === "glass"
          ? `rgba(255,249,240,${glassAlpha})`
          : settings.cardChrome === "outline"
            ? `rgba(255,249,240,${glassAlpha})`
            : "#FFF9F0",
      border:
        contrast === "strong"
          ? "rgba(184, 147, 98, 0.28)"
          : contrast === "soft"
            ? "rgba(184, 147, 98, 0.14)"
            : "rgba(184, 147, 98, 0.2)",
      text: "#382617",
      muted: "#745742",
    };
  }

  return {
    background: contrast === "strong" ? "#070b16" : "#0b0d12",
    panel:
      settings.cardChrome === "glass"
        ? "rgba(18, 23, 34, 0.78)"
        : settings.cardChrome === "outline"
          ? "rgba(18, 23, 34, 0.9)"
          : contrast === "soft"
            ? "rgba(20, 24, 36, 0.78)"
            : "#121722",
    border: contrast === "strong" ? "rgba(148, 163, 184, 0.22)" : "rgba(148, 163, 184, 0.12)",
    text: "#f8fafc",
    muted: "#94a3b8",
  };
}

export function readPersistedSettings(
  storage: StorageLike | null = getBrowserStorage()
): {
  organizationSettings: OrganizationSettings;
  personalSettings: PersonalSettings;
} | null {
  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    return normalizePersistedSettingsPayload(JSON.parse(raw) as Partial<PersistedSettingsPayload>);
  } catch {
    return null;
  }
}

export function normalizePersistedSettingsPayload(
  parsed: Partial<PersistedSettingsPayload> | null | undefined
): {
  organizationSettings: OrganizationSettings;
  personalSettings: PersonalSettings;
} | null {
  if (!parsed) {
    return null;
  }

  if (parsed.version !== SETTINGS_SCHEMA_VERSION) {
    return null;
  }

  if (!parsed.organizationSettings || !parsed.personalSettings) {
    return null;
  }

  return {
    organizationSettings: sanitizeSettings<OrganizationSettings>(
      DEFAULT_ORGANIZATION_SETTINGS,
      parsed.organizationSettings,
      ORGANIZATION_SETTINGS_KEYS
    ),
    personalSettings: sanitizeSettings<PersonalSettings>(
      DEFAULT_PERSONAL_SETTINGS,
      parsed.personalSettings,
      PERSONAL_SETTINGS_KEYS
    ),
  };
}

export function serializePersistedSettings(
  payload: Pick<PersistedSettingsPayload, "organizationSettings" | "personalSettings">
): PersistedSettingsPayload {
  return {
    version: SETTINGS_SCHEMA_VERSION,
    organizationSettings: sanitizeSettings<OrganizationSettings>(
      DEFAULT_ORGANIZATION_SETTINGS,
      payload.organizationSettings,
      ORGANIZATION_SETTINGS_KEYS
    ),
    personalSettings: sanitizeSettings<PersonalSettings>(
      DEFAULT_PERSONAL_SETTINGS,
      payload.personalSettings,
      PERSONAL_SETTINGS_KEYS
    ),
  };
}

export function writePersistedSettings(
  payload: Pick<PersistedSettingsPayload, "organizationSettings" | "personalSettings">,
  storage: StorageLike | null = getBrowserStorage()
) {
  if (!storage) {
    return;
  }

  storage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify(serializePersistedSettings(payload))
  );
}

export function resetOrganizationSettingsTab(
  current: OrganizationSettings,
  tab: OrganizationSettingsTab
) {
  const reset = { ...current };
  const mutableReset = reset as unknown as Record<string, unknown>;
  const defaults = DEFAULT_ORGANIZATION_SETTINGS as unknown as Record<string, unknown>;

  for (const key of ORGANIZATION_TAB_KEYS[tab]) {
    mutableReset[key] = defaults[key];
  }

  return reset;
}

export function resetPersonalSettingsTab(current: PersonalSettings, tab: PersonalSettingsTab) {
  const reset = { ...current };
  const mutableReset = reset as unknown as Record<string, unknown>;
  const defaults = DEFAULT_PERSONAL_SETTINGS as unknown as Record<string, unknown>;

  for (const key of PERSONAL_TAB_KEYS[tab]) {
    mutableReset[key] = defaults[key];
  }

  return reset;
}

export function formatMoney(amount: number, settings: OrganizationSettings) {
  const absolute = Math.abs(amount);
  const formatter = new Intl.NumberFormat(settings.locale, {
    style: "currency",
    currency: settings.defaultCurrency,
    currencyDisplay: settings.currencyDisplay,
    minimumFractionDigits: settings.moneyDecimals,
    maximumFractionDigits: settings.moneyDecimals,
    useGrouping: settings.numberGrouping === "grouped",
  });

  const formatted = formatter.format(absolute);
  if (amount < 0 && settings.negativeNumberFormat === "parentheses") {
    return `(${formatted})`;
  }

  return amount < 0 ? `-${formatted}` : formatted;
}

export function formatDate(
  value: string,
  settings: Pick<OrganizationSettings, "locale" | "dateFormat" | "monthStyle">
) {
  const date = parseDateOnly(value);
  const day = new Intl.DateTimeFormat(settings.locale, {
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
  const month = new Intl.DateTimeFormat(settings.locale, {
    month: settings.monthStyle,
    timeZone: "UTC",
  }).format(date);
  const year = new Intl.DateTimeFormat(settings.locale, {
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

  switch (settings.dateFormat) {
    case "day-month-year":
      return `${day} ${month} ${year}`;
    case "year-month-day":
      return `${year} ${month} ${day}`;
    default:
      return `${month} ${day}, ${year}`;
  }
}

export function formatPeriod(start: string, end: string, settings: OrganizationSettings) {
  if (settings.payPeriodLabelStyle === "compact") {
    return `${formatDate(start, settings)} - ${formatDate(end, settings)}`;
  }

  return `Pay period ${formatDate(start, settings)} through ${formatDate(end, settings)}`;
}

export function formatTimestamp(value: string, settings: OrganizationSettings) {
  if (settings.auditTimeStyle === "relative") {
    return formatRelativeTimestamp(value, settings.locale);
  }

  return new Intl.DateTimeFormat(settings.locale, {
    year: "numeric",
    month: settings.monthStyle,
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: settings.timezone,
  }).format(new Date(value));
}

export function resolveNextPaydayDate(
  runs: Array<Pick<PayrollRun, "periodEnd">>,
  settings: Pick<
    OrganizationSettings,
    "newRunCadence" | "periodAnchorDay"
  >,
  todayInput: Date = new Date()
) {
  const today = startOfUtcDay(todayInput);

  if (settings.newRunCadence === "monthly") {
    let candidate = setUtcAnchorDay(today, settings.periodAnchorDay);

    if (candidate < today) {
      candidate = setUtcAnchorDay(
        new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1, 12, 0, 0, 0)),
        settings.periodAnchorDay
      );
    }

    return candidate.toISOString().slice(0, 10);
  }

  const latestHistoricalRun = [...runs].sort((left, right) =>
    right.periodEnd.localeCompare(left.periodEnd)
  )[0];

  let candidate = latestHistoricalRun
    ? parseDateOnly(latestHistoricalRun.periodEnd)
    : setUtcAnchorDay(today, settings.periodAnchorDay);

  while (candidate < today) {
    candidate = addUtcDays(candidate, 14);
  }

  return candidate.toISOString().slice(0, 10);
}

export function formatNextPayday(
  runs: Array<Pick<PayrollRun, "periodEnd">>,
  settings: Pick<
    OrganizationSettings,
    | "dashboardPaydayFormat"
    | "locale"
    | "dateFormat"
    | "monthStyle"
    | "newRunCadence"
    | "periodAnchorDay"
  >,
  todayInput: Date = new Date()
) {
  const nextPayday = resolveNextPaydayDate(runs, settings, todayInput);

  if (settings.dashboardPaydayFormat === "relative") {
    const next = parseDateOnly(nextPayday);
    const today = startOfUtcDay(todayInput);
    const deltaDays = Math.max(
      0,
      Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    );

    return new Intl.RelativeTimeFormat(settings.locale, { numeric: "auto" }).format(deltaDays, "day");
  }

  return formatDate(nextPayday, settings);
}

export function orderAlertsBySeverity<T extends { severity: SeverityLevel }>(
  alerts: readonly T[],
  criticalFirst: boolean
) {
  if (!criticalFirst) {
    return [...alerts];
  }

  return [...alerts].sort((left, right) => {
    if (left.severity === right.severity) {
      return 0;
    }

    return left.severity === "critical" ? -1 : 1;
  });
}

export function resolveUiTokensFromSettings(
  organizationSettings: OrganizationSettings,
  personalSettings: PersonalSettings
) {
  const accent = getAccentTokens(
    organizationSettings.accentPalette,
    organizationSettings.themeMode
  );
  const surfaces = getSurfaceTokens(organizationSettings);

  return {
    theme: organizationSettings.themeMode,
    attributes: {
      contentWidth: organizationSettings.contentWidth,
      tableDensity: organizationSettings.tableDensity,
      motionLevel: organizationSettings.motionLevel,
      rowHoverEmphasis: personalSettings.rowHoverEmphasis,
      cardChrome: organizationSettings.cardChrome,
      radiusScale: organizationSettings.radiusScale,
      backgroundOrnaments: organizationSettings.backgroundOrnaments,
      buttonEmphasis: organizationSettings.buttonEmphasis,
      pageTransitions: String(personalSettings.pageTransitions),
    },
    cssVariables: {
      "--primary": accent.primary,
      "--primary-strong": accent.primaryStrong,
      "--primary-glow": accent.primaryGlow,
      "--surface-base": surfaces.background,
      "--surface-panel": surfaces.panel,
      "--surface-border": surfaces.border,
      "--text-primary": surfaces.text,
      "--text-muted": surfaces.muted,
    } as Record<string, string>,
  };
}
