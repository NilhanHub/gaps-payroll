import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeEmployeeRecord, usePayrollStore } from "./index";
import { DEFAULT_ORGANIZATION_SETTINGS, DEFAULT_PERSONAL_SETTINGS } from "./settings";

function seedStore() {
  const now = new Date().toISOString();

  usePayrollStore.setState({
    employees: {
      "emp-1": normalizeEmployeeRecord({
        id: "emp-1",
        legalFirstName: "John",
        legalLastName: "Doe",
        workEmail: "john@example.com",
        status: "active",
        department: "Engineering",
        role: "Developer",
        startDate: "2020-01-01"
      })
    },
    compProfiles: {
      "emp-1": {
        employeeId: "emp-1",
        baseSalary: 120000,
        payFrequency: "monthly",
        currency: "USD"
      }
    },
    deductions: {},
    adjustments: {},
    statutoryProfileTemplates: {},
    employeeStatutoryAssignments: {},
    alerts: {},
    auditLogs: [],
    organizationSettings: DEFAULT_ORGANIZATION_SETTINGS,
    personalSettings: DEFAULT_PERSONAL_SETTINGS,
    appDataHydrated: false,
    settingsHydrated: false,
    demoDataBootstrapped: false,
    payrollRuns: {
      "draft-run": {
        id: "draft-run",
        periodStart: "2026-01-01",
        periodEnd: "2026-01-31",
        status: "draft",
        createdAt: now,
        updatedAt: now
      },
      "review-run": {
        id: "review-run",
        periodStart: "2026-01-01",
        periodEnd: "2026-01-31",
        status: "review",
        createdAt: now,
        updatedAt: now
      },
      "approved-run": {
        id: "approved-run",
        periodStart: "2026-01-01",
        periodEnd: "2026-01-31",
        status: "approved",
        createdAt: now,
        updatedAt: now
      },
      "completed-run": {
        id: "completed-run",
        periodStart: "2026-01-01",
        periodEnd: "2026-01-31",
        status: "completed",
        createdAt: now,
        updatedAt: now
      }
    },
    payrollEntries: {
      "draft-entry": {
        id: "draft-entry",
        payrollRunId: "draft-run",
        employeeId: "emp-1",
        grossPay: 10000,
        netPay: 8000,
        totalDeductions: 2000,
        totalVoluntaryDeductions: 2000,
        totalEmployeeStatutoryDeductions: 0,
        totalEmployerStatutoryContributions: 0,
        deductionBreakdown: [],
        status: "draft"
      },
      "review-entry": {
        id: "review-entry",
        payrollRunId: "review-run",
        employeeId: "emp-1",
        grossPay: 10000,
        netPay: 8000,
        totalDeductions: 2000,
        totalVoluntaryDeductions: 2000,
        totalEmployeeStatutoryDeductions: 0,
        totalEmployerStatutoryContributions: 0,
        deductionBreakdown: [],
        status: "review"
      },
      "approved-entry": {
        id: "approved-entry",
        payrollRunId: "approved-run",
        employeeId: "emp-1",
        grossPay: 10000,
        netPay: 8000,
        totalDeductions: 2000,
        totalVoluntaryDeductions: 2000,
        totalEmployeeStatutoryDeductions: 0,
        totalEmployerStatutoryContributions: 0,
        deductionBreakdown: [],
        status: "approved"
      },
      "completed-entry": {
        id: "completed-entry",
        payrollRunId: "completed-run",
        employeeId: "emp-1",
        grossPay: 10000,
        netPay: 8000,
        totalDeductions: 2000,
        totalVoluntaryDeductions: 2000,
        totalEmployeeStatutoryDeductions: 0,
        totalEmployerStatutoryContributions: 0,
        deductionBreakdown: [],
        status: "completed"
      }
    }
  });
}

function actionsFor(entityId: string, action: string) {
  return usePayrollStore
    .getState()
    .auditLogs.filter((log) => log.entityId === entityId && log.action === action);
}

describe("Payroll Store Lock Semantics", () => {
  beforeEach(() => {
    seedStore();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("allows updating a draft payroll entry and records an audit event", () => {
    const { updatePayrollEntry } = usePayrollStore.getState();

    updatePayrollEntry("draft-entry", { netPay: 8500 }, "admin");

    const entry = usePayrollStore.getState().payrollEntries["draft-entry"];
    expect(entry.netPay).toBe(8500);
    expect(actionsFor("draft-entry", "UPDATE_PAYROLL_ENTRY")).toHaveLength(1);
  });

  it.each([
    ["review-entry", "Attempted to mutate locked payroll entry review-entry"],
    ["approved-entry", "Attempted to mutate locked payroll entry approved-entry"],
    ["completed-entry", "Attempted to mutate locked payroll entry completed-entry"]
  ])(
    "rejects locked entry mutation for %s",
    (entryId, warningMessage) => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { updatePayrollEntry } = usePayrollStore.getState();
      const initialAuditCount = usePayrollStore.getState().auditLogs.length;
      const initialNetPay = usePayrollStore.getState().payrollEntries[entryId].netPay;

      updatePayrollEntry(entryId, { netPay: initialNetPay + 500 }, "admin");

      const entry = usePayrollStore.getState().payrollEntries[entryId];
      expect(entry.netPay).toBe(initialNetPay);
      expect(usePayrollStore.getState().auditLogs).toHaveLength(initialAuditCount);
      expect(actionsFor(entryId, "UPDATE_PAYROLL_ENTRY")).toHaveLength(0);
      expect(warnSpy).toHaveBeenCalledWith(warningMessage);
    }
  );

  it("allows generating entries for a draft run and records the compute audit", () => {
    const { generatePayrollEntries } = usePayrollStore.getState();

    generatePayrollEntries("draft-run", "admin");

    const state = usePayrollStore.getState();
    const entries = Object.values(state.payrollEntries).filter((entry) => entry.payrollRunId === "draft-run");
    expect(entries.length).toBeGreaterThan(0);
    expect(actionsFor("draft-run", "GENERATE_PAYROLL_ENTRIES")).toHaveLength(1);
  });

  it.each([
    ["review-run", "Attempted to compute locked run review-run"],
    ["approved-run", "Attempted to compute locked run approved-run"],
    ["completed-run", "Attempted to compute locked run completed-run"]
  ])(
    "rejects recompute on locked run %s",
    (runId, warningMessage) => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { generatePayrollEntries } = usePayrollStore.getState();
      const initialAuditCount = usePayrollStore.getState().auditLogs.length;
      const initialEntries = Object.values(usePayrollStore.getState().payrollEntries).filter(
        (entry) => entry.payrollRunId === runId
      );

      generatePayrollEntries(runId, "admin");

      const finalEntries = Object.values(usePayrollStore.getState().payrollEntries).filter(
        (entry) => entry.payrollRunId === runId
      );
      expect(finalEntries).toEqual(initialEntries);
      expect(usePayrollStore.getState().auditLogs).toHaveLength(initialAuditCount);
      expect(actionsFor(runId, "GENERATE_PAYROLL_ENTRIES")).toHaveLength(0);
      expect(warnSpy).toHaveBeenCalledWith(warningMessage);
    }
  );

  it("allows valid forward transitions and keeps run and entry status aligned", () => {
    const { updateRunStatus } = usePayrollStore.getState();

    updateRunStatus("draft-run", "review", "admin");
    updateRunStatus("review-run", "approved", "admin");
    updateRunStatus("approved-run", "completed", "admin");

    const state = usePayrollStore.getState();
    expect(state.payrollRuns["draft-run"].status).toBe("review");
    expect(state.payrollEntries["draft-entry"].status).toBe("review");
    expect(state.payrollRuns["review-run"].status).toBe("approved");
    expect(state.payrollEntries["review-entry"].status).toBe("approved");
    expect(state.payrollRuns["approved-run"].status).toBe("completed");
    expect(state.payrollEntries["approved-entry"].status).toBe("completed");
    expect(actionsFor("draft-run", "UPDATE_RUN_STATUS")).toHaveLength(1);
    expect(actionsFor("review-run", "UPDATE_RUN_STATUS")).toHaveLength(1);
    expect(actionsFor("approved-run", "UPDATE_RUN_STATUS")).toHaveLength(1);
  });

  it.each([
    ["review-run", "draft", "review-entry", "review", "Attempted invalid run status transition review -> draft for review-run"],
    ["approved-run", "draft", "approved-entry", "approved", "Attempted invalid run status transition approved -> draft for approved-run"],
    ["completed-run", "draft", "completed-entry", "completed", "Attempted invalid run status transition completed -> draft for completed-run"],
    ["draft-run", "approved", "draft-entry", "draft", "Attempted invalid run status transition draft -> approved for draft-run"],
    ["draft-run", "completed", "draft-entry", "draft", "Attempted invalid run status transition draft -> completed for draft-run"],
    ["review-run", "completed", "review-entry", "review", "Attempted invalid run status transition review -> completed for review-run"]
  ])(
    "rejects invalid transition %s -> %s",
    (runId, nextStatus, entryId, expectedEntryStatus, warningMessage) => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { updateRunStatus } = usePayrollStore.getState();
      const stateBefore = usePayrollStore.getState();
      const initialAuditCount = stateBefore.auditLogs.length;
      const initialRunStatus = stateBefore.payrollRuns[runId].status;
      const initialEntryStatus = stateBefore.payrollEntries[entryId].status;

      updateRunStatus(runId, nextStatus as never, "admin");

      const state = usePayrollStore.getState();
      expect(state.payrollRuns[runId].status).toBe(initialRunStatus);
      expect(state.payrollEntries[entryId].status).toBe(initialEntryStatus);
      expect(state.payrollEntries[entryId].status).toBe(expectedEntryStatus);
      expect(state.auditLogs).toHaveLength(initialAuditCount);
      expect(actionsFor(runId, "UPDATE_RUN_STATUS")).toHaveLength(0);
      expect(warnSpy).toHaveBeenCalledWith(warningMessage);
    }
  );
});
