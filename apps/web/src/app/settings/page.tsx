"use client";

import { Button } from "@demo-payroll/ui";
import {
  formatDate,
  formatMoney,
  formatPeriod,
  resetOrganizationSettingsTab as resetOrganizationSettingsTabHelper,
  usePayrollStore,
  type OrganizationSettings,
  type PersonalSettings,
} from "@demo-payroll/store";
import { useEffect, useMemo, useState } from "react";
import { resolveReadOnlyWorkspaceMessage } from "@/lib/workspace-surface";

const LAST_SETTINGS_TAB_KEY = "demo-payroll:last-settings-tab";

type SettingsTabId =
  | "organization"
  | "brand-appearance"
  | "regional-money"
  | "payroll-defaults"
  | "workflow-approvals"
  | "alerts-audit"
  | "workspace";

type FieldDefinition = {
  key: string;
  label: string;
  description: string;
  type: "text" | "email" | "textarea" | "number" | "select" | "toggle";
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: string | number | boolean; label: string }>;
};

type TabConfig = {
  id: SettingsTabId;
  label: string;
  scope: "organization" | "personal";
  mode: "live" | "save";
  description: string;
  badge: string;
  fields: FieldDefinition[];
};

const TAB_CONFIG: TabConfig[] = [
  {
    id: "organization",
    label: "Organization",
    scope: "organization",
    mode: "live",
    badge: "Global",
    description: "Identity, nouns, and workspace copy that affect the live shell.",
    fields: [
      { key: "companyName", label: "Company name", description: "Shown in the shell, title, and settings.", type: "text" },
      { key: "workspaceLabel", label: "Workspace label", description: "Appears in header breadcrumbs.", type: "text" },
      { key: "environmentLabel", label: "Header environment label", description: "Shown in the top-right shell status.", type: "text" },
      { key: "adminDisplayName", label: "Admin display name", description: "Shown in the shell identity block.", type: "text" },
      { key: "adminRoleLabel", label: "Admin role label", description: "Shown under the current signed-in identity.", type: "text" },
      { key: "employeePlural", label: "Employee plural", description: "Used in nav and list labels.", type: "text" },
      { key: "payrollSingular", label: "Payroll singular", description: "Used for create-run language.", type: "text" },
      { key: "payrollPlural", label: "Payroll plural", description: "Used in nav and page headers.", type: "text" },
      { key: "dashboardWelcomeCopy", label: "Dashboard welcome copy", description: "Live hero text on the dashboard.", type: "textarea" },
      {
        key: "logoMode",
        label: "Logo mode",
        description: "Controls how the shell brand renders.",
        type: "select",
        options: [
          { value: "wordmark", label: "Wordmark" },
          { value: "monogram", label: "Monogram" },
          { value: "remote-logo", label: "Remote logo label" },
        ],
      },
      { key: "logoSource", label: "Logo or monogram source", description: "Used when monogram or remote label mode is active.", type: "text" },
    ],
  },
  {
    id: "brand-appearance",
    label: "Brand & Appearance",
    scope: "organization",
    mode: "live",
    badge: "Live",
    description: "Theme, palette, spacing density, motion, and shell feel.",
    fields: [
      { key: "themeMode", label: "Theme mode", description: "Switch between dark and light.", type: "select", options: [{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }] },
      { key: "accentPalette", label: "Accent palette", description: "Controls primary actions and highlights.", type: "select", options: [{ value: "indigo", label: "Indigo" }, { value: "emerald", label: "Emerald" }, { value: "amber", label: "Amber" }, { value: "rose", label: "Rose" }, { value: "ocean", label: "Ocean" }] },
      { key: "surfaceContrast", label: "Surface contrast", description: "Tunes background and panel separation.", type: "select", options: [{ value: "soft", label: "Soft" }, { value: "balanced", label: "Balanced" }, { value: "strong", label: "Strong" }] },
      { key: "cardChrome", label: "Card chrome", description: "Controls panel surface treatment.", type: "select", options: [{ value: "solid", label: "Solid" }, { value: "glass", label: "Glass" }, { value: "outline", label: "Outline" }] },
      { key: "radiusScale", label: "Radius scale", description: "Changes corner softness across cards, inputs, and drawers.", type: "select", options: [{ value: "soft", label: "Soft" }, { value: "rounded", label: "Rounded" }, { value: "sharp", label: "Sharp" }] },
      { key: "contentWidth", label: "Content width", description: "Controls dashboard and settings page breadth.", type: "select", options: [{ value: "normal", label: "Normal" }, { value: "wide", label: "Wide" }] },
      { key: "tableDensity", label: "Table density", description: "Changes row height in data tables.", type: "select", options: [{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }] },
      { key: "motionLevel", label: "Motion level", description: "Reduce or keep transitions across the app.", type: "select", options: [{ value: "full", label: "Full" }, { value: "reduced", label: "Reduced" }] },
      { key: "backgroundOrnaments", label: "Background ornaments", description: "Toggles the ambient glow texture.", type: "select", options: [{ value: "on", label: "On" }, { value: "off", label: "Off" }] },
      { key: "buttonEmphasis", label: "Button emphasis", description: "Controls primary button glow weight.", type: "select", options: [{ value: "soft", label: "Soft" }, { value: "bold", label: "Bold" }] },
    ],
  },
  {
    id: "regional-money",
    label: "Regional & Money",
    scope: "organization",
    mode: "live",
    badge: "Live",
    description: "Locale, timezone, currency, date patterns, and number style.",
    fields: [
      { key: "locale", label: "Locale", description: "Used for dates and numbers.", type: "select", options: [{ value: "en-US", label: "English (US)" }, { value: "en-GB", label: "English (UK)" }, { value: "fr-FR", label: "French (FR)" }, { value: "de-DE", label: "German (DE)" }] },
      { key: "timezone", label: "Timezone", description: "Used for audit timestamps.", type: "select", options: [{ value: "America/New_York", label: "America/New_York" }, { value: "Europe/London", label: "Europe/London" }, { value: "Europe/Paris", label: "Europe/Paris" }, { value: "Asia/Colombo", label: "Asia/Colombo" }] },
      { key: "defaultCurrency", label: "Default currency", description: "Used for dashboard, summaries, and payroll money output.", type: "select", options: [{ value: "USD", label: "USD" }, { value: "EUR", label: "EUR" }, { value: "GBP", label: "GBP" }, { value: "LKR", label: "LKR" }] },
      { key: "currencyDisplay", label: "Currency display", description: "Show symbol or ISO code.", type: "select", options: [{ value: "symbol", label: "Symbol" }, { value: "code", label: "Code" }] },
      { key: "dateFormat", label: "Date format", description: "Applied to shared date rendering.", type: "select", options: [{ value: "month-day-year", label: "Month Day Year" }, { value: "day-month-year", label: "Day Month Year" }, { value: "year-month-day", label: "Year Month Day" }] },
      { key: "payPeriodLabelStyle", label: "Pay period label", description: "Controls period label verbosity.", type: "select", options: [{ value: "verbose", label: "Verbose" }, { value: "compact", label: "Compact" }] },
      { key: "numberGrouping", label: "Number grouping", description: "Thousands separators on or off.", type: "select", options: [{ value: "grouped", label: "Grouped" }, { value: "plain", label: "Plain" }] },
      { key: "moneyDecimals", label: "Money decimals", description: "Decimal precision for money formatting.", type: "number", min: 0, max: 4, step: 1 },
      { key: "negativeNumberFormat", label: "Negative number style", description: "Choose minus sign or parentheses.", type: "select", options: [{ value: "minus", label: "Minus" }, { value: "parentheses", label: "Parentheses" }] },
      { key: "monthStyle", label: "Month style", description: "Controls month names in dates.", type: "select", options: [{ value: "short", label: "Short" }, { value: "long", label: "Long" }] },
      { key: "dashboardPaydayFormat", label: "Dashboard payday format", description: "Show next payday as absolute or relative.", type: "select", options: [{ value: "absolute", label: "Absolute" }, { value: "relative", label: "Relative" }] },
    ],
  },
  {
    id: "payroll-defaults",
    label: "Payroll Defaults",
    scope: "organization",
    mode: "save",
    badge: "Save",
    description: "Defaults for compensation, run creation, rounding, and employee inclusion.",
    fields: [
      { key: "defaultPayFrequency", label: "Default pay frequency", description: "Used when a comp profile is missing.", type: "select", options: [{ value: "monthly", label: "Monthly" }, { value: "biweekly", label: "Biweekly" }] },
      { key: "defaultCompCurrency", label: "Default compensation currency", description: "Applied to new or missing comp profiles.", type: "select", options: [{ value: "USD", label: "USD" }, { value: "EUR", label: "EUR" }, { value: "GBP", label: "GBP" }, { value: "LKR", label: "LKR" }] },
      { key: "salaryInputStep", label: "Salary input step", description: "Controls the compensation drawer increment.", type: "number", min: 1, max: 5000, step: 1 },
      { key: "newRunCadence", label: "New-run cadence", description: "Prefills the new run modal window.", type: "select", options: [{ value: "monthly", label: "Monthly" }, { value: "biweekly", label: "Biweekly" }] },
      { key: "periodAnchorDay", label: "Period anchor day", description: "Used when pre-filling new run periods.", type: "number", min: 1, max: 28, step: 1 },
      { key: "autoOpenNewRunAfterCreate", label: "Auto-open new run", description: "Navigate into the created run detail page.", type: "toggle" },
      { key: "autoComputeAfterCreate", label: "Auto-compute after create", description: "Compute entries immediately after creating a run.", type: "toggle" },
      { key: "draftRecomputePolicy", label: "Draft recompute policy", description: "Allow replacement or require manual cleanup.", type: "select", options: [{ value: "replace", label: "Replace existing entries" }, { value: "manual", label: "Manual only" }] },
      { key: "autoApplyPendingOneTimeDeductions", label: "Auto-apply pending one-time deductions", description: "Include pending one-time deductions during generation.", type: "toggle" },
      { key: "employeeInclusionRule", label: "Employee inclusion rule", description: "Decide whether overlap terminations still participate.", type: "select", options: [{ value: "include-overlap", label: "Include overlap terminations" }, { value: "active-only", label: "Active employees only" }] },
      { key: "grossRoundingPrecision", label: "Gross rounding precision", description: "Decimal precision for gross-pay calculations.", type: "number", min: 0, max: 4, step: 1 },
      { key: "deductionRoundingPrecision", label: "Deduction rounding precision", description: "Decimal precision for deduction snapshots.", type: "number", min: 0, max: 4, step: 1 },
    ],
  },
  {
    id: "workflow-approvals",
    label: "Workflow & Approvals",
    scope: "organization",
    mode: "save",
    badge: "Save",
    description: "Real control over confirmations, side panels, locking, and completion flow.",
    fields: [
      { key: "confirmCompute", label: "Confirm compute", description: "Require confirmation before computing a run.", type: "toggle" },
      { key: "confirmSubmit", label: "Confirm submit", description: "Require confirmation before submitting for review.", type: "toggle" },
      { key: "confirmApprove", label: "Confirm approve", description: "Require confirmation before approving a run.", type: "toggle" },
      { key: "confirmComplete", label: "Confirm complete", description: "Require confirmation before marking complete.", type: "toggle" },
      { key: "requireEntriesBeforeSubmit", label: "Require entries before submit", description: "Prevents empty drafts from entering review.", type: "toggle" },
      { key: "autoCompleteOnApprove", label: "Auto-complete on approve", description: "Immediately moves approved runs to completed.", type: "toggle" },
      { key: "showAlertsPanel", label: "Show alerts panel", description: "Display alerts in run detail.", type: "toggle" },
      { key: "showAuditPanel", label: "Show audit panel", description: "Display the audit feed in run detail.", type: "toggle" },
      { key: "sidePanelOrder", label: "Side-panel order", description: "Choose which panel appears first.", type: "select", options: [{ value: "alerts-first", label: "Alerts first" }, { value: "audit-first", label: "Audit first" }] },
      { key: "stickyApprovalBar", label: "Sticky approval bar", description: "Keep the lifecycle bar pinned on large screens.", type: "toggle" },
      { key: "showLockBadges", label: "Show lock badges", description: "Display lock icons in locked payroll rows.", type: "toggle" },
      { key: "auditActorLabel", label: "Audit actor label", description: "Label used before actor names in the audit feed.", type: "text" },
    ],
  },
  {
    id: "alerts-audit",
    label: "Alerts & Audit",
    scope: "organization",
    mode: "save",
    badge: "Save",
    description: "Thresholds, severity, visibility, and audit-feed style.",
    fields: [
      { key: "enableMissingCompAlerts", label: "Enable missing-comp alerts", description: "Raise alerts when active employees lack comp profiles.", type: "toggle" },
      { key: "enableUnusualVarianceAlerts", label: "Enable unusual-variance alerts", description: "Raise alerts when pay variance exceeds threshold.", type: "toggle" },
      { key: "enableMissingStatutoryAlerts", label: "Enable missing statutory alerts", description: "Raise alerts when active employees have no statutory profile assignment.", type: "toggle" },
      { key: "enableIncompleteStatutoryAlerts", label: "Enable incomplete statutory alerts", description: "Raise alerts when assigned statutory profiles are missing required employee data.", type: "toggle" },
      { key: "varianceThreshold", label: "Variance threshold", description: "Fractional threshold for unusual-variance alerts.", type: "number", min: 0.05, max: 1, step: 0.01 },
      { key: "missingCompSeverity", label: "Missing-comp severity", description: "Severity level for missing comp profiles.", type: "select", options: [{ value: "warning", label: "Warning" }, { value: "critical", label: "Critical" }] },
      { key: "unusualVarianceSeverity", label: "Variance severity", description: "Severity level for variance alerts.", type: "select", options: [{ value: "warning", label: "Warning" }, { value: "critical", label: "Critical" }] },
      { key: "statutoryAlertSeverity", label: "Statutory alert severity", description: "Severity level for missing or incomplete statutory setup alerts.", type: "select", options: [{ value: "warning", label: "Warning" }, { value: "critical", label: "Critical" }] },
      { key: "showDashboardAlerts", label: "Show dashboard alerts", description: "Display alert callouts on the dashboard.", type: "toggle" },
      { key: "showRunDetailAlerts", label: "Show run-detail alerts", description: "Display alerts inside run detail.", type: "toggle" },
      { key: "criticalAlertsFirst", label: "Critical-first sort", description: "Sort critical issues ahead of warnings.", type: "toggle" },
      { key: "auditTimeStyle", label: "Audit time style", description: "Show absolute or relative timestamps.", type: "select", options: [{ value: "absolute", label: "Absolute" }, { value: "relative", label: "Relative" }] },
      { key: "auditSummaryStyle", label: "Audit summary style", description: "Render verbose or concise summaries.", type: "select", options: [{ value: "verbose", label: "Verbose" }, { value: "concise", label: "Concise" }] },
      { key: "logSettingsChanges", label: "Log settings changes", description: "Generate audit events for settings updates.", type: "toggle" },
      { key: "showAuditActorChip", label: "Show actor chip", description: "Show actor labels in audit history.", type: "toggle" },
    ],
  },
  {
    id: "workspace",
    label: "My Workspace",
    scope: "personal",
    mode: "live",
    badge: "Personal",
    description: "Personal shell, dashboard, and detail-view preferences.",
    fields: [
      { key: "landingPage", label: "Landing page", description: "Controls the shell home target.", type: "select", options: [{ value: "dashboard", label: "Dashboard" }, { value: "employees", label: "Employees" }, { value: "payroll-runs", label: "Payroll runs" }, { value: "statutory-profiles", label: "Statutory profiles" }, { value: "settings", label: "Settings" }] },
      { key: "rememberLastSettingsTab", label: "Remember last settings tab", description: "Restore the last opened tab on return.", type: "toggle" },
      { key: "compactSidebar", label: "Compact sidebar", description: "Reduce nav width and density.", type: "toggle" },
      { key: "showDashboardStats", label: "Show dashboard stats", description: "Display the stats grid on the dashboard.", type: "toggle" },
      { key: "showRecentRuns", label: "Show recent runs", description: "Display the recent payroll runs card.", type: "toggle" },
      { key: "showShortcuts", label: "Show shortcuts", description: "Display the shortcut stack on the dashboard.", type: "toggle" },
      { key: "defaultAlertsCollapsed", label: "Collapse alerts by default", description: "Start run-detail alerts in a collapsed state.", type: "toggle" },
      { key: "defaultAuditCollapsed", label: "Collapse audit by default", description: "Start run-detail audit in a collapsed state.", type: "toggle" },
      { key: "stickyTableHeaders", label: "Sticky table headers", description: "Keep data headers pinned while scrolling.", type: "toggle" },
      { key: "breadcrumbDepth", label: "Breadcrumb depth", description: "How many breadcrumb segments to show.", type: "select", options: [{ value: 1, label: "1 level" }, { value: 2, label: "2 levels" }, { value: 3, label: "3 levels" }] },
      { key: "pageTransitions", label: "Page transitions", description: "Enable or disable route transition animations.", type: "toggle" },
      { key: "rowHoverEmphasis", label: "Row hover emphasis", description: "Choose a subtle or stronger table hover effect.", type: "select", options: [{ value: "subtle", label: "Subtle" }, { value: "high", label: "High" }] },
    ],
  },
];

export default function SettingsPage() {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  const personalSettings = usePayrollStore((state) => state.personalSettings);
  const runtimeCapabilities = usePayrollStore((state) => state.runtimeCapabilities);
  const flushPendingPersistence = usePayrollStore((state) => state.flushPendingPersistence);
  const updateOrganizationSettings = usePayrollStore((state) => state.updateOrganizationSettings);
  const updatePersonalSettings = usePayrollStore((state) => state.updatePersonalSettings);
  const resetSettingsTab = usePayrollStore((state) => state.resetSettingsTab);
  const isReadOnly = !runtimeCapabilities.canMutateData;
  const readOnlyReason = resolveReadOnlyWorkspaceMessage(runtimeCapabilities);
  const [activeTab, setActiveTab] = useState<SettingsTabId>("organization");
  const [organizationDraft, setOrganizationDraft] = useState<OrganizationSettings>(organizationSettings);
  const [isSavingTab, setIsSavingTab] = useState(false);

  useEffect(() => {
    setOrganizationDraft(organizationSettings);
  }, [organizationSettings]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    if (!personalSettings.rememberLastSettingsTab) {
      window.localStorage.removeItem(LAST_SETTINGS_TAB_KEY);
      setActiveTab("organization");
      return;
    }

    const stored = window.localStorage.getItem(LAST_SETTINGS_TAB_KEY);
    if (stored && TAB_CONFIG.some((tab) => tab.id === stored)) {
      setActiveTab(stored as SettingsTabId);
    }
  }, [personalSettings.rememberLastSettingsTab]);

  useEffect(() => {
    if (typeof window === "undefined" || !personalSettings.rememberLastSettingsTab) {
      return;
    }

    window.localStorage.setItem(LAST_SETTINGS_TAB_KEY, activeTab);
  }, [activeTab, personalSettings.rememberLastSettingsTab]);

  const currentTab = TAB_CONFIG.find((tab) => tab.id === activeTab) ?? TAB_CONFIG[0];
  const isOperationalTab = currentTab.scope === "organization" && currentTab.mode === "save";
  const curatedLightMode =
    currentTab.scope === "organization" &&
    (isOperationalTab ? organizationDraft.themeMode : organizationSettings.themeMode) === "light";
  const currentValues =
    currentTab.scope === "personal"
      ? (personalSettings as unknown as Record<string, unknown>)
      : ((isOperationalTab ? organizationDraft : organizationSettings) as unknown as Record<string, unknown>);

  const dirtyKeys = useMemo(() => {
    if (!isOperationalTab) {
      return [];
    }

    return currentTab.fields
      .map((field) => field.key)
      .filter((key) => organizationSettings[key as keyof OrganizationSettings] !== organizationDraft[key as keyof OrganizationSettings]);
  }, [currentTab.fields, isOperationalTab, organizationDraft, organizationSettings]);

  const applyLiveField = (tab: TabConfig, key: string, value: unknown) => {
    if (tab.scope === "personal") {
      updatePersonalSettings({ [key]: value } as Partial<PersonalSettings>, "settings-page");
      return;
    }

    updateOrganizationSettings({ [key]: value } as Partial<OrganizationSettings>, "settings-page");
  };

  const handleFieldChange = (tab: TabConfig, key: string, value: unknown) => {
    if (tab.mode === "save" && tab.scope === "organization") {
      setOrganizationDraft((previous) => ({
        ...previous,
        [key]: value,
      }));
      return;
    }

    applyLiveField(tab, key, value);
  };

  const handleResetTab = () => {
    if (currentTab.scope === "personal") {
      resetSettingsTab("personal", "workspace", "settings-page");
      return;
    }

    if (currentTab.mode === "live") {
      resetSettingsTab("organization", currentTab.id, "settings-page");
      return;
    }

    setOrganizationDraft((previous) => resetOrganizationSettingsTabHelper(previous, currentTab.id as never));
  };

  const handleSaveTab = async () => {
    if (!isOperationalTab || dirtyKeys.length === 0) {
      return;
    }

    const updates = dirtyKeys.reduce<Partial<OrganizationSettings>>((accumulator, key) => {
      (accumulator as unknown as Record<string, unknown>)[key] =
        organizationDraft[key as keyof OrganizationSettings];
      return accumulator;
    }, {});

    setIsSavingTab(true);
    try {
      updateOrganizationSettings(updates, "settings-page");
      await flushPendingPersistence();
    } finally {
      setIsSavingTab(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="surface-elevated rounded-[1.4rem] px-4 py-5 sm:rounded-[2rem] sm:px-6 sm:py-7">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
              Enterprise Settings
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Settings Workspace</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                Configure branding, regional formatting, payroll defaults, workflow behavior, alerts, and workspace
                preferences from one trusted settings workspace. Every change here persists and updates the live app.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 xl:w-[28rem]">
            <MiniStat label="Company" value={organizationSettings.companyName} />
            <MiniStat label="Currency" value={organizationSettings.defaultCurrency} />
            <MiniStat label="Home target" value={personalSettings.landingPage} />
          </div>
        </div>
      </div>

      <div className="space-y-4 lg:hidden" data-testid="settings-mobile-tab-strip">
        <div className="touch-scroll-strip">
          {TAB_CONFIG.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
                  active
                    ? "surface-card border-primary/25 bg-primary/10 text-foreground shadow-[0_18px_32px_var(--glow-soft)]"
                    : "border-border/70 bg-background/45 text-muted-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="settings-main-grid grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside data-testid="settings-desktop-nav" className="surface-shell hidden rounded-[1.6rem] p-3 lg:block">
          <div className="space-y-2">
            {TAB_CONFIG.map((tab) => {
              const active = tab.id === activeTab;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full rounded-[1.25rem] border px-4 py-3 text-left transition-all ${
                    active
                      ? "surface-card border-primary/25 bg-primary/10 text-foreground shadow-[0_18px_32px_var(--glow-soft)]"
                      : "interactive-tile border-transparent bg-transparent text-muted-foreground hover:border-border hover:bg-muted/40 hover:text-foreground"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold">{tab.label}</span>
                    <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em]">
                      {tab.badge}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">{tab.description}</p>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="space-y-6">
          <div className="surface-card rounded-[1.4rem] p-4 sm:rounded-[1.75rem] sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <h2 className="text-2xl font-bold tracking-tight">{currentTab.label}</h2>
                  <span className="rounded-full border border-border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    {currentTab.scope === "organization" ? "Organization" : "My Workspace"}
                  </span>
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                  {isOperationalTab
                    ? "These controls use an explicit Save action because they affect payroll behavior."
                    : "These controls apply live and persist immediately in this workspace."}
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Button variant="ghost" onClick={handleResetTab} disabled={isReadOnly} className="w-full sm:w-auto">
                  Reset Tab
                </Button>
                {isOperationalTab ? (
                  <Button onClick={handleSaveTab} disabled={isReadOnly || dirtyKeys.length === 0 || isSavingTab} className="w-full sm:w-auto">
                    {isSavingTab ? "Saving..." : "Save Changes"}
                  </Button>
                ) : (
                  <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-400">
                    {isReadOnly ? "Read-only" : "Live Sync"}
                  </span>
                )}
              </div>
            </div>
          </div>

          <fieldset disabled={isReadOnly} className="space-y-6 disabled:opacity-70">
            {isReadOnly ? (
              <div className="tone-warning-surface rounded-[1.2rem] px-4 py-3 text-sm">
                {readOnlyReason}
              </div>
            ) : null}

            <PreviewPanel
              tabId={currentTab.id}
              organizationValues={(currentTab.scope === "organization"
                ? (currentValues as unknown as OrganizationSettings)
                : organizationSettings)}
              personalValues={(currentTab.scope === "personal"
                ? (currentValues as unknown as PersonalSettings)
                : personalSettings)}
            />

            <div className="grid gap-4 xl:grid-cols-2">
              {currentTab.fields.map((field) => (
                <FieldCard
                  key={field.key}
                  field={field}
                  value={currentValues[field.key]}
                  disabled={field.key === "accentPalette" && curatedLightMode}
                  helperText={
                    field.key === "accentPalette" && curatedLightMode
                      ? "Light mode uses the curated champagne palette."
                      : null
                  }
                  onChange={(value) => handleFieldChange(currentTab, field.key, value)}
                />
              ))}
            </div>
          </fieldset>

          {isOperationalTab ? (
            <div data-testid="settings-save-bar-wrapper" className="sticky bottom-3 sm:bottom-4">
              <div className="surface-elevated rounded-[1.2rem] border-primary/20 px-4 py-4 sm:rounded-[1.4rem] sm:px-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-sm font-semibold">Operational settings are staged locally until you save.</p>
                    <p className="text-xs text-muted-foreground">
                      {dirtyKeys.length === 0
                        ? "No staged changes right now."
                        : `${dirtyKeys.length} staged change${dirtyKeys.length === 1 ? "" : "s"} ready to apply to the live workflow.`}
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button variant="secondary" onClick={handleResetTab} disabled={isReadOnly} className="w-full sm:w-auto">
                      Reset Draft
                    </Button>
                    <Button onClick={handleSaveTab} disabled={isReadOnly || dirtyKeys.length === 0 || isSavingTab} className="w-full sm:w-auto">
                      {isSavingTab ? "Saving..." : `Save ${currentTab.label}`}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function FieldCard({
  field,
  value,
  disabled = false,
  helperText = null,
  onChange,
}: {
  field: FieldDefinition;
  value: unknown;
  disabled?: boolean;
  helperText?: string | null;
  onChange: (value: unknown) => void;
}) {
  const inputId = `settings-${field.key}`;
  const labelId = `${inputId}-label`;
  const descriptionId = `${inputId}-description`;

  return (
    <div className={`surface-card rounded-[1.35rem] p-5 ${disabled ? "opacity-75" : ""}`}>
      <div className="space-y-1">
        <label id={labelId} htmlFor={inputId} className="text-sm font-semibold">
          {field.label}
        </label>
        <p id={descriptionId} className="text-xs leading-5 text-muted-foreground">
          {field.description}
        </p>
        {helperText ? (
          <p className="text-xs leading-5 text-primary">{helperText}</p>
        ) : null}
      </div>
      <div className="mt-4">
        {field.type === "textarea" ? (
          <textarea
            id={inputId}
            data-testid={inputId}
            aria-label={field.label}
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
            value={String(value ?? "")}
            onChange={(event) => onChange(event.target.value)}
            placeholder={field.placeholder}
            rows={4}
            disabled={disabled}
            className="form-input min-h-[7rem] w-full rounded-xl px-4 py-3 text-sm"
          />
        ) : field.type === "select" ? (
          <select
            id={inputId}
            data-testid={inputId}
            aria-label={field.label}
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
            value={String(value)}
            onChange={(event) => onChange(parseSelectValue(event.target.value, value))}
            disabled={disabled}
            className="form-select w-full rounded-xl px-4 py-3 text-sm"
          >
            {field.options?.map((option) => (
              <option key={String(option.value)} value={String(option.value)}>
                {option.label}
              </option>
            ))}
          </select>
        ) : field.type === "toggle" ? (
          <button
            type="button"
            id={inputId}
            data-testid={inputId}
            aria-label={field.label}
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
            aria-pressed={Boolean(value)}
            disabled={disabled}
            onClick={() => onChange(!Boolean(value))}
            className={`inline-flex min-w-[7rem] items-center justify-between rounded-full border px-3 py-2 text-sm font-medium transition ${
              value
                ? "border-primary/30 bg-primary/10 text-foreground shadow-[0_10px_24px_var(--glow-soft)]"
                : "border-border bg-background/70 text-muted-foreground"
            }`}
          >
            <span>{Boolean(value) ? "Enabled" : "Disabled"}</span>
            <span
              className={`h-5 w-9 rounded-full p-0.5 transition ${
                value ? "bg-primary/20" : "bg-muted"
              }`}
            >
              <span
                className={`block h-4 w-4 rounded-full bg-white shadow transition ${
                  value ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </span>
          </button>
        ) : (
          <input
            id={inputId}
            data-testid={inputId}
            aria-label={field.label}
            aria-labelledby={labelId}
            aria-describedby={descriptionId}
            type={field.type}
            value={String(value ?? "")}
            onChange={(event) =>
              onChange(field.type === "number" ? Number(event.target.value) : event.target.value)
            }
            min={field.min}
            max={field.max}
            step={field.step}
            placeholder={field.placeholder}
            disabled={disabled}
            className="form-input w-full rounded-xl px-4 py-3 text-sm"
          />
        )}
      </div>
    </div>
  );
}

function PreviewPanel({
  tabId,
  organizationValues,
  personalValues,
}: {
  tabId: SettingsTabId;
  organizationValues: OrganizationSettings;
  personalValues: PersonalSettings;
}) {
  if (tabId === "organization") {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <PreviewCard title="Brand shell" value={organizationValues.companyName} note={`${organizationValues.workspaceLabel} · ${organizationValues.environmentLabel}`} />
        <PreviewCard title="Workspace identity" value={organizationValues.adminDisplayName} note={organizationValues.adminRoleLabel} />
        <PreviewCard title="Vocabulary" value={`${organizationValues.employeePlural} / ${organizationValues.payrollPlural}`} note="Nav and dashboard wording update live." />
      </div>
    );
  }

  if (tabId === "brand-appearance") {
    return (
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="surface-card rounded-[1.5rem] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Selected theme preview
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                These samples show the colors currently applied to your workspace. Use the
                controls below to change them.
              </p>
            </div>
            <span className="rounded-full border border-border bg-background/70 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Display only
            </span>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <PreviewSwatch
              title="Primary accent"
              note="Used for highlighted actions, active states, and key emphasis."
              swatchClass="bg-primary shadow-[0_16px_40px_var(--primary-glow)]"
            />
            <PreviewSwatch
              title="Surface"
              note="Used for cards, panels, and primary workspace surfaces."
              swatchClass="border border-border bg-card"
            />
            <PreviewSwatch
              title="Muted surface"
              note="Used for supporting panels, filters, and lower-emphasis sections."
              swatchClass="border border-border bg-muted"
            />
          </div>

          <div className="mt-4 rounded-[1.2rem] border border-border bg-background/45 p-4">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
              Sample actions
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Preview only - these samples are not clickable.
            </p>
            <div
              aria-hidden="true"
              className="mt-4 grid gap-3 sm:grid-cols-2 pointer-events-none select-none"
            >
              <PreviewActionSample title="Primary action sample" variant="primary" />
              <PreviewActionSample title="Secondary action sample" variant="secondary" />
            </div>
          </div>
        </div>
        <LayoutTonePreview organizationValues={organizationValues} />
      </div>
    );
  }

  if (tabId === "regional-money") {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <PreviewCard title="Money" value={formatMoney(12845.67, organizationValues)} note="All payroll totals use this format." />
        <PreviewCard title="Date" value={formatDate("2026-03-16", organizationValues)} note={formatPeriod("2026-03-01", "2026-03-31", organizationValues)} />
        <PreviewCard title="Region" value={organizationValues.timezone} note={`${organizationValues.locale} · ${organizationValues.dashboardPaydayFormat} payday`} />
      </div>
    );
  }

  if (tabId === "payroll-defaults") {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <PreviewCard title="Create-run behavior" value={organizationValues.newRunCadence} note={`Anchor day ${organizationValues.periodAnchorDay} · auto-open ${booleanLabel(organizationValues.autoOpenNewRunAfterCreate)}`} />
        <PreviewCard title="Comp fallback" value={`${organizationValues.defaultPayFrequency} / ${organizationValues.defaultCompCurrency}`} note={`Salary step ${organizationValues.salaryInputStep}`} />
        <PreviewCard title="Generation rules" value={`Gross ${organizationValues.grossRoundingPrecision}dp`} note={`Deductions ${organizationValues.deductionRoundingPrecision}dp · ${organizationValues.employeeInclusionRule}`} />
      </div>
    );
  }

  if (tabId === "workflow-approvals") {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <PreviewCard title="Approvals" value={`Confirm submit: ${booleanLabel(organizationValues.confirmSubmit)}`} note={`Auto-complete on approve: ${booleanLabel(organizationValues.autoCompleteOnApprove)}`} />
        <PreviewCard title="Panels" value={`${organizationValues.sidePanelOrder.replace("-", " ")}`} note={`Alerts ${booleanLabel(organizationValues.showAlertsPanel)} · Audit ${booleanLabel(organizationValues.showAuditPanel)}`} />
        <PreviewCard title="Locking cues" value={`Sticky bar ${booleanLabel(organizationValues.stickyApprovalBar)}`} note={`Lock badges ${booleanLabel(organizationValues.showLockBadges)} · ${organizationValues.auditActorLabel}`} />
      </div>
    );
  }

  if (tabId === "alerts-audit") {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <PreviewCard title="Threshold" value={`${Math.round(organizationValues.varianceThreshold * 100)}% variance`} note={`${organizationValues.unusualVarianceSeverity} unusual variance`} />
        <PreviewCard title="Visibility" value={`Dashboard ${booleanLabel(organizationValues.showDashboardAlerts)}`} note={`Run detail ${booleanLabel(organizationValues.showRunDetailAlerts)} · statutory ${organizationValues.statutoryAlertSeverity}`} />
        <PreviewCard title="Audit style" value={organizationValues.auditTimeStyle} note={`${organizationValues.auditSummaryStyle} summaries · actor chip ${booleanLabel(organizationValues.showAuditActorChip)}`} />
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <PreviewCard title="Home target" value={personalValues.landingPage} note={`Remember tab ${booleanLabel(personalValues.rememberLastSettingsTab)}`} />
      <PreviewCard title="Dashboard" value={`Stats ${booleanLabel(personalValues.showDashboardStats)}`} note={`Recent runs ${booleanLabel(personalValues.showRecentRuns)} · shortcuts ${booleanLabel(personalValues.showShortcuts)}`} />
      <PreviewCard title="Detail views" value={`Sticky headers ${booleanLabel(personalValues.stickyTableHeaders)}`} note={`Breadcrumb depth ${personalValues.breadcrumbDepth} · transitions ${booleanLabel(personalValues.pageTransitions)}`} />
    </div>
  );
}

function PreviewCard({ title, value, note }: { title: string; value: string; note: string }) {
  return (
    <div className="surface-card rounded-[1.2rem] p-4 sm:rounded-[1.4rem] sm:p-5">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{title}</p>
      <p className="mt-3 break-words text-lg font-semibold tracking-tight sm:text-xl">{value}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">{note}</p>
    </div>
  );
}

function PreviewSwatch({
  title,
  note,
  swatchClass,
}: {
  title: string;
  note: string;
  swatchClass: string;
}) {
  return (
    <div className="rounded-[1.2rem] border border-border bg-background/45 p-3">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{note}</p>
      <div className={`mt-3 h-12 rounded-2xl ${swatchClass}`} />
    </div>
  );
}

function PreviewActionSample({
  title,
  variant,
}: {
  title: string;
  variant: "primary" | "secondary";
}) {
  const label = variant === "primary" ? "Primary Action" : "Secondary";

  return (
    <div className="rounded-[1.2rem] border border-border bg-background/45 p-3">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <div
        className={`button-base mt-3 cursor-default ${
          variant === "primary" ? "button-primary" : "button-secondary"
        }`}
      >
        {label}
      </div>
    </div>
  );
}

function LayoutTonePreview({
  organizationValues,
}: {
  organizationValues: OrganizationSettings;
}) {
  const densityValue =
    organizationValues.tableDensity === "compact" ? "Compact rows" : "Comfortable rows";
  const widthValue =
    organizationValues.contentWidth === "wide" ? "Wide frame" : "Normal frame";
  const emphasisValue =
    organizationValues.buttonEmphasis === "soft" ? "Soft glow" : "Bold glow";
  const rowHeightClass =
    organizationValues.tableDensity === "compact" ? "h-8" : "h-10";
  const widthPreviewClass =
    organizationValues.contentWidth === "wide" ? "w-full" : "w-3/4";

  return (
    <div className="surface-card rounded-[1.2rem] p-4 sm:rounded-[1.4rem] sm:p-5">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
        Layout tone
      </p>
      <p className="mt-3 break-words text-lg font-semibold tracking-tight sm:text-xl">
        {organizationValues.tableDensity} tables
      </p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        {organizationValues.contentWidth} width · {organizationValues.buttonEmphasis} buttons
      </p>

      <div className="mt-5 grid gap-3">
        <LayoutToneBlock title="Table density" value={densityValue}>
          <div aria-hidden="true" className="mt-3 space-y-2">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className={`flex items-center gap-2 rounded-[0.95rem] border border-border/70 bg-background/60 px-2.5 ${rowHeightClass}`}
              >
                <div className="h-2 w-2 rounded-full bg-primary/80" />
                <div className="h-2 flex-1 rounded-full bg-foreground/12" />
                <div className="h-2 w-10 rounded-full bg-muted-foreground/20" />
              </div>
            ))}
          </div>
        </LayoutToneBlock>

        <LayoutToneBlock title="Content width" value={widthValue}>
          <div aria-hidden="true" className="mt-3 rounded-[0.95rem] border border-border/70 bg-background/60 p-2.5">
            <div className="rounded-[0.8rem] border border-dashed border-border/70 px-2 py-2">
              <div
                className={`h-2 rounded-full bg-foreground/18 transition-all ${widthPreviewClass}`}
              />
            </div>
          </div>
        </LayoutToneBlock>

        <LayoutToneBlock title="Button emphasis" value={emphasisValue}>
          <div aria-hidden="true" className="mt-3">
            <div
              className={`button-base w-full cursor-default justify-center pointer-events-none select-none ${
                organizationValues.buttonEmphasis === "soft"
                  ? "button-primary shadow-[0_10px_24px_var(--glow-soft)]"
                  : "button-primary"
              }`}
            >
              Primary Action
            </div>
          </div>
        </LayoutToneBlock>
      </div>
    </div>
  );
}

function LayoutToneBlock({
  title,
  value,
  children,
}: {
  title: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-[1.05rem] border border-border bg-background/45 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          {title}
        </p>
        <p className="text-xs font-medium text-muted-foreground">{value}</p>
      </div>
      {children}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface-shell rounded-[1.1rem] px-4 py-4 sm:rounded-[1.3rem]">
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <p className="mt-2 break-words text-lg font-semibold">{value}</p>
    </div>
  );
}

function booleanLabel(value: boolean) {
  return value ? "On" : "Off";
}

function parseSelectValue(raw: string, currentValue: unknown) {
  if (typeof currentValue === "number") {
    return Number(raw);
  }

  if (typeof currentValue === "boolean") {
    return raw === "true";
  }

  return raw;
}
