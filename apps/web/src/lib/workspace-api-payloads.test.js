import { describe, expect, test } from "bun:test";

import {
  normalizePersistedAppPayload,
  normalizePersistedSettingsPayload,
} from "@demo-payroll/store";

import {
  serializeWorkspaceAppDataResponsePayload,
  serializeWorkspaceSettingsResponsePayload,
} from "./workspace-api-payloads";

describe("workspace api payload serialization", () => {
  test("returns versioned app-data payloads that the client can hydrate after refresh", () => {
    const payload = serializeWorkspaceAppDataResponsePayload({
      employees: {
        "emp-1": {
          id: "emp-1",
          employeeNumber: "EMP-001",
          legalFirstName: "Quinn",
          legalLastName: "Analyst",
          preferredName: null,
          workEmail: "quinn.analyst@example.com",
          personalEmail: null,
          phone: null,
          status: "active",
          department: "QA",
          division: null,
          role: "Tester",
          jobLevel: "individual",
          managerEmployeeId: null,
          workLocation: null,
          employmentType: "full-time",
          standardHoursPerWeek: 40,
          startDate: "2026-03-21",
          endDate: null,
          dateOfBirth: null,
          governmentId: {
            type: null,
            value: null,
          },
          address: {
            line1: null,
            line2: null,
            city: null,
            stateOrRegion: null,
            postalCode: null,
            countryOrRegion: null,
          },
        },
      },
      compProfiles: {},
      deductions: {},
      payrollRuns: {},
      payrollEntries: {},
      statutoryProfileTemplates: {},
      employeeStatutoryAssignments: {},
      auditLogs: [],
      demoDataBootstrapped: false,
    });

    expect(payload?.version).toBe(3);
    expect(normalizePersistedAppPayload(payload)).not.toBeNull();
    expect(normalizePersistedAppPayload(payload)?.employees["emp-1"]?.employeeNumber).toBe(
      "EMP-001"
    );
  });

  test("returns versioned settings payloads that the client can hydrate after refresh", () => {
    const payload = serializeWorkspaceSettingsResponsePayload({
      organizationSettings: {
        companyName: "Demo Payroll",
        workspaceLabel: "Organization",
        environmentLabel: "Personal Workspace",
        adminDisplayName: "Payroll QA Probe",
        adminRoleLabel: "Owner",
        employeePlural: "Employees",
        payrollSingular: "Payroll Run",
        payrollPlural: "Payroll Runs",
        dashboardWelcomeCopy: "Keep payroll moving.",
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
      },
      personalSettings: {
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
      },
    });

    expect(payload?.version).toBe(1);
    expect(normalizePersistedSettingsPayload(payload)).not.toBeNull();
    expect(normalizePersistedSettingsPayload(payload)?.organizationSettings.environmentLabel).toBe(
      "Personal Workspace"
    );
  });
});
