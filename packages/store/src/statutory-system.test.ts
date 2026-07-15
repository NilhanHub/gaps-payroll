import { beforeEach, describe, expect, it } from "vitest";
import { normalizeEmployeeRecord, usePayrollStore } from "./index";
import { DEFAULT_ORGANIZATION_SETTINGS, DEFAULT_PERSONAL_SETTINGS } from "./settings";
import type {
  Employee,
  EmployeeStatutoryAssignment,
  PayrollRun,
  StatutoryProfileTemplate,
} from "./types";

function resetStore() {
  usePayrollStore.setState({
    employees: {},
    compProfiles: {},
    deductions: {},
    adjustments: {},
    statutoryProfileTemplates: {},
    employeeStatutoryAssignments: {},
    payrollRuns: {},
    payrollEntries: {},
    alerts: {},
    auditLogs: [],
    organizationSettings: { ...DEFAULT_ORGANIZATION_SETTINGS },
    personalSettings: { ...DEFAULT_PERSONAL_SETTINGS },
    appDataHydrated: true,
    settingsHydrated: true,
    demoDataBootstrapped: false,
  });
}

function seedEmployee(overrides: Partial<Employee> = {}) {
  return normalizeEmployeeRecord({
    id: "emp-1",
    employeeNumber: "EMP-001",
    legalFirstName: "Alice",
    legalLastName: "Johnson",
    preferredName: "AJ",
    workEmail: "alice@example.com",
    personalEmail: "alice.personal@example.com",
    phone: "+1 212 555 0101",
    status: "active",
    department: "Engineering",
    division: "Technology",
    role: "Senior Engineer",
    jobLevel: "senior",
    managerEmployeeId: null,
    workLocation: "New York Hub",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2024-03-18",
    endDate: null,
    dateOfBirth: "1992-08-16",
    governmentId: {
      type: "passport",
      value: "P-AJ-4821",
    },
    address: {
      line1: "18 Hudson Avenue",
      line2: null,
      city: "New York",
      stateOrRegion: "NY",
      postalCode: "10013",
      countryOrRegion: "United States",
    },
    ...overrides,
  });
}

function seedRun(id: string, periodStart: string, periodEnd: string): PayrollRun {
  return {
    id,
    periodStart,
    periodEnd,
    status: "draft",
    createdAt: `${periodEnd}T12:00:00.000Z`,
    updatedAt: `${periodEnd}T12:00:00.000Z`,
  };
}

function seedTemplate(overrides: Partial<StatutoryProfileTemplate> = {}): StatutoryProfileTemplate {
  return {
    id: "template-1",
    name: "Global Standard",
    jurisdictionLabel: "General Jurisdiction",
    code: "GLOBAL-STD",
    status: "active",
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    requiredEmployeeFields: ["employmentType", "workLocation"],
    notes: null,
    rules: [
      {
        id: "rule-social",
        label: "Core Social Contribution",
        category: "social-security",
        calculationType: "percentage",
        basis: "gross-pay",
        employeeShare: 10,
        employerShare: 5,
        thresholdAmount: null,
        capAmount: null,
        roundingPrecision: 2,
        withholdingOrder: 1,
        appliesToEmploymentTypes: ["full-time"],
        minimumAge: null,
        maximumAge: null,
        brackets: null,
      },
    ],
    ...overrides,
  };
}

function seedAssignment(
  overrides: Partial<EmployeeStatutoryAssignment> = {}
): EmployeeStatutoryAssignment {
  return {
    id: "assignment-1",
    employeeId: "emp-1",
    statutoryProfileTemplateId: "template-1",
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    status: "active",
    ...overrides,
  };
}

describe("statutory payroll system", () => {
  beforeEach(() => {
    resetStore();
  });

  it("generates employee statutory deductions and employer contributions from an active assignment", () => {
    usePayrollStore.setState((state) => {
      state.employees["emp-1"] = seedEmployee();
      state.compProfiles["emp-1"] = {
        employeeId: "emp-1",
        baseSalary: 120000,
        payFrequency: "monthly",
        currency: "USD",
      };
      state.payrollRuns["run-mar"] = seedRun("run-mar", "2026-03-01", "2026-03-31");
      state.statutoryProfileTemplates["template-1"] = seedTemplate();
      state.employeeStatutoryAssignments["assignment-1"] = seedAssignment();
    });

    usePayrollStore.getState().generatePayrollEntries("run-mar", "admin-user");

    const entry = Object.values(usePayrollStore.getState().payrollEntries).find(
      (candidate) => candidate.payrollRunId === "run-mar" && candidate.employeeId === "emp-1"
    );

    expect(entry).toBeDefined();
    expect(entry?.grossPay).toBe(10000);
    expect(entry?.totalVoluntaryDeductions).toBe(0);
    expect(entry?.totalEmployeeStatutoryDeductions).toBe(1000);
    expect(entry?.totalEmployerStatutoryContributions).toBe(500);
    expect(entry?.totalDeductions).toBe(1000);
    expect(entry?.netPay).toBe(9000);
    expect(entry?.deductionBreakdown).toEqual([
      {
        id: expect.stringContaining("rule-social"),
        name: "Core Social Contribution",
        amount: 1000,
        classification: "statutory",
        payer: "employee",
        sourceType: "statutory-profile",
        sourceStatutoryTemplateId: "template-1",
        sourceStatutoryRuleId: "rule-social",
        category: "social-security",
      },
      {
        id: expect.stringContaining("rule-social"),
        name: "Core Social Contribution",
        amount: 500,
        classification: "statutory",
        payer: "employer",
        sourceType: "statutory-profile",
        sourceStatutoryTemplateId: "template-1",
        sourceStatutoryRuleId: "rule-social",
        category: "social-security",
      },
    ]);
  });

  it("creates a missing statutory profile alert without blocking payroll generation", () => {
    usePayrollStore.setState((state) => {
      state.employees["emp-1"] = seedEmployee();
      state.compProfiles["emp-1"] = {
        employeeId: "emp-1",
        baseSalary: 120000,
        payFrequency: "monthly",
        currency: "USD",
      };
      state.payrollRuns["run-mar"] = seedRun("run-mar", "2026-03-01", "2026-03-31");
    });

    usePayrollStore.getState().generatePayrollEntries("run-mar", "admin-user");

    const entry = Object.values(usePayrollStore.getState().payrollEntries).find(
      (candidate) => candidate.payrollRunId === "run-mar"
    );
    const alert = Object.values(usePayrollStore.getState().alerts).find(
      (candidate) => candidate.type === "missing-statutory-profile"
    );

    expect(entry).toBeDefined();
    expect(entry?.totalEmployeeStatutoryDeductions).toBe(0);
    expect(entry?.totalEmployerStatutoryContributions).toBe(0);
    expect(alert?.severity).toBe(DEFAULT_ORGANIZATION_SETTINGS.statutoryAlertSeverity);
    expect(alert?.message).toContain("missing a statutory profile assignment");
  });

  it("creates an incomplete statutory profile alert when required employee data is missing", () => {
    usePayrollStore.setState((state) => {
      state.employees["emp-1"] = seedEmployee({
        workLocation: null,
        governmentId: {
          type: null,
          value: null,
        },
      });
      state.compProfiles["emp-1"] = {
        employeeId: "emp-1",
        baseSalary: 120000,
        payFrequency: "monthly",
        currency: "USD",
      };
      state.payrollRuns["run-mar"] = seedRun("run-mar", "2026-03-01", "2026-03-31");
      state.statutoryProfileTemplates["template-1"] = seedTemplate({
        requiredEmployeeFields: ["workLocation", "governmentId"],
      });
      state.employeeStatutoryAssignments["assignment-1"] = seedAssignment();
    });

    usePayrollStore.getState().generatePayrollEntries("run-mar", "admin-user");

    const entry = Object.values(usePayrollStore.getState().payrollEntries).find(
      (candidate) => candidate.payrollRunId === "run-mar"
    );
    const alert = Object.values(usePayrollStore.getState().alerts).find(
      (candidate) => candidate.type === "incomplete-statutory-profile"
    );

    expect(entry).toBeDefined();
    expect(entry?.totalEmployeeStatutoryDeductions).toBe(0);
    expect(entry?.totalEmployerStatutoryContributions).toBe(0);
    expect(alert?.message).toContain("Work Location");
    expect(alert?.message).toContain("Official ID");
  });

  it("preserves historical statutory snapshots when the template changes later", () => {
    usePayrollStore.setState((state) => {
      state.employees["emp-1"] = seedEmployee();
      state.compProfiles["emp-1"] = {
        employeeId: "emp-1",
        baseSalary: 120000,
        payFrequency: "monthly",
        currency: "USD",
      };
      state.payrollRuns["run-mar"] = seedRun("run-mar", "2026-03-01", "2026-03-31");
      state.payrollRuns["run-apr"] = seedRun("run-apr", "2026-04-01", "2026-04-30");
      state.statutoryProfileTemplates["template-1"] = seedTemplate();
      state.employeeStatutoryAssignments["assignment-1"] = seedAssignment();
    });

    const store = usePayrollStore.getState();
    store.generatePayrollEntries("run-mar", "admin-user");
    const firstEntry = Object.values(usePayrollStore.getState().payrollEntries).find(
      (candidate) => candidate.payrollRunId === "run-mar"
    );

    store.updateStatutoryProfileTemplate(
      "template-1",
      {
        rules: [
          {
            ...seedTemplate().rules[0],
            employeeShare: 12,
            employerShare: 6,
          },
        ],
      },
      "admin-user"
    );

    store.generatePayrollEntries("run-apr", "admin-user");
    const secondEntry = Object.values(usePayrollStore.getState().payrollEntries).find(
      (candidate) => candidate.payrollRunId === "run-apr"
    );

    expect(firstEntry?.totalEmployeeStatutoryDeductions).toBe(1000);
    expect(firstEntry?.totalEmployerStatutoryContributions).toBe(500);
    expect(secondEntry?.totalEmployeeStatutoryDeductions).toBe(1200);
    expect(secondEntry?.totalEmployerStatutoryContributions).toBe(600);
  });
});
