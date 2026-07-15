import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_DATASET_CONTRACT } from "../../../apps/web/src/lib/demo-dataset-contract";
import { buildDemoAppDataPayload, seedDemoData } from "../../../apps/web/src/lib/demo-seed";
import { APP_DATA_STORAGE_KEY } from "./app-data";
import {
  getEmployeeStatutoryAssignmentContext,
  normalizeEmployeeRecord,
  usePayrollStore,
} from "./index";
import {
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PERSONAL_SETTINGS,
} from "./settings";
import type { AuditEvent } from "./types";
import { LOCAL_DEMO_RUNTIME_CAPABILITIES, resetPayrollPersistenceAdapter } from "./runtime";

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
    }),
  };
}

function resetStoreState() {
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
    organizationSettings: DEFAULT_ORGANIZATION_SETTINGS,
    personalSettings: DEFAULT_PERSONAL_SETTINGS,
    appDataHydrated: false,
    settingsHydrated: false,
    demoDataBootstrapped: false,
    runtimeCapabilities: LOCAL_DEMO_RUNTIME_CAPABILITIES,
    runtimeLoadError: null,
    runtimePersistenceStatus: "idle",
    pendingPersistenceCount: 0,
    lastPersistedAt: null,
    runtimePersistenceError: null,
  });
}

function readPersistedAppData(storage: ReturnType<typeof localStorageMock>) {
  return JSON.parse(storage.getItem(APP_DATA_STORAGE_KEY) ?? "null");
}

async function waitForAppDataHydration() {
  await vi.waitFor(() => {
    expect(usePayrollStore.getState().appDataHydrated).toBe(true);
  });
}

async function flushPersistedAppData() {
  await usePayrollStore.getState().flushPendingPersistence();
}

describe("app data persistence", () => {
  beforeEach(() => {
    resetPayrollPersistenceAdapter();
    resetStoreState();
  });

  afterEach(() => {
    resetPayrollPersistenceAdapter();
    vi.unstubAllGlobals();
  });

  it("persists a created payroll run and restores it after hydration", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    const store = usePayrollStore.getState();
    const runId = store.createPayrollRun("2026-03-01", "2026-03-31", "admin-user");
    if (!runId) {
      throw new Error("Expected local payroll run creation to succeed.");
    }
    await flushPersistedAppData();
    const persisted = readPersistedAppData(storage);

    expect(persisted.payrollRuns[runId]).toBeDefined();
    expect(persisted.demoDataBootstrapped).toBe(false);

    resetStoreState();
    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();

    const rehydrated = usePayrollStore.getState();
    expect(rehydrated.appDataHydrated).toBe(true);
    expect(rehydrated.payrollRuns[runId]).toBeDefined();
    expect(rehydrated.payrollRuns[runId].periodEnd).toBe("2026-03-31");
  });

  it("persists employee edits and restores them after hydration", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    const store = usePayrollStore.getState();
    store.setEmployees([
      normalizeEmployeeRecord({
        id: "emp-1",
        legalFirstName: "Alice",
        legalLastName: "Johnson",
        workEmail: "alice@example.com",
        status: "active",
        department: "Engineering",
        role: "Senior Engineer",
        startDate: "2024-03-18",
        endDate: null,
      }),
    ]);
    store.updateEmployee("emp-1", { department: "Client Success" }, "admin-user");
    await flushPersistedAppData();

    resetStoreState();
    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();

    const rehydrated = usePayrollStore.getState();
    expect(rehydrated.employees["emp-1"].department).toBe("Client Success");
  });

  it("hydrates legacy employee payloads into the enterprise person record", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    storage.setItem(
      APP_DATA_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        demoDataBootstrapped: true,
        employees: {
          "emp-legacy": {
            id: "emp-legacy",
            name: "Mia Legacy",
            email: "mia.legacy@example.com",
            status: "active",
            department: "Finance",
            role: "Analyst",
            startDate: "2025-02-01",
            endDate: null,
          },
        },
        compProfiles: {},
        deductions: {},
        payrollRuns: {},
        payrollEntries: {},
        auditLogs: [],
      })
    );

    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();

    const employee = usePayrollStore.getState().employees["emp-legacy"];
    expect(employee.employeeNumber).toBe("EMP-LEGACY");
    expect(employee.legalFirstName).toBe("Mia");
    expect(employee.legalLastName).toBe("Legacy");
    expect(employee.workEmail).toBe("mia.legacy@example.com");
  });

  it("persists historical audit events without changing their timestamps or summaries", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    const seededEvents: AuditEvent[] = [
      {
        id: "seeded-audit-created",
        timestamp: "2026-02-01T09:00:00.000Z",
        userId: "system-seed",
        action: "CREATE_PAYROLL_RUN",
        entityId: "run-feb-2026",
        entityType: "payroll-run",
        changeSummary: "Created payroll run for period 2026-02-01 to 2026-02-28",
      },
      {
        id: "seeded-audit-completed",
        timestamp: "2026-02-28T11:00:00.000Z",
        userId: "system-seed",
        action: "UPDATE_RUN_STATUS",
        entityId: "run-feb-2026",
        entityType: "payroll-run",
        changeSummary: "Updated payroll run run-feb-2026 status from approved to completed",
      },
    ];

    usePayrollStore.getState().seedAuditLogs(seededEvents);
    await flushPersistedAppData();

    resetStoreState();
    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();

    const rehydrated = usePayrollStore.getState().auditLogs;
    expect(rehydrated).toEqual(seededEvents);
  });

  it("bootstraps demo data once and does not overwrite later persisted user data", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();
    seedDemoData(usePayrollStore.getState());
    await flushPersistedAppData();

    let state = usePayrollStore.getState();
    expect(state.demoDataBootstrapped).toBe(true);
    expect(Object.keys(state.payrollRuns)).toHaveLength(DEMO_DATASET_CONTRACT.historicalPayrollRunCount);

    const customRunId = state.createPayrollRun(
      DEMO_DATASET_CONTRACT.defaultMarchPayrollPeriod.start,
      DEMO_DATASET_CONTRACT.defaultMarchPayrollPeriod.end,
      "admin-user"
    );
    if (!customRunId) {
      throw new Error("Expected seeded local payroll run creation to succeed.");
    }
    await flushPersistedAppData();

    resetStoreState();
    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();
    seedDemoData(usePayrollStore.getState());
    await flushPersistedAppData();

    state = usePayrollStore.getState();
    expect(state.demoDataBootstrapped).toBe(true);
    expect(Object.keys(state.payrollRuns)).toHaveLength(
      DEMO_DATASET_CONTRACT.historicalPayrollRunCount + 1
    );
    expect(state.payrollRuns[customRunId]).toBeDefined();
  });

  it("persists the canonical demo bootstrap atomically in a single app-data write", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();
    seedDemoData(usePayrollStore.getState());
    await flushPersistedAppData();

    expect(storage.setItem).toHaveBeenCalledTimes(1);

    const persisted = readPersistedAppData(storage);
    expect(persisted.demoDataBootstrapped).toBe(true);
    expect(Object.keys(persisted.statutoryProfileTemplates)).toHaveLength(3);
    expect(Object.keys(persisted.employeeStatutoryAssignments)).toHaveLength(11);
  });

  it("seeds an 11-person default workspace with 10 active employees who are ready for payroll", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();
    seedDemoData(usePayrollStore.getState());
    await flushPersistedAppData();

    const state = usePayrollStore.getState();
    const employeeList = Object.values(state.employees);
    const activeEmployees = employeeList.filter((employee) => employee.status === "active");
    const inactiveEmployees = employeeList.filter((employee) => employee.status === "inactive");

    expect(employeeList).toHaveLength(DEMO_DATASET_CONTRACT.totalEmployees);
    expect(activeEmployees).toHaveLength(DEMO_DATASET_CONTRACT.activeEmployees);
    expect(inactiveEmployees).toHaveLength(DEMO_DATASET_CONTRACT.inactiveEmployees);

    for (const employee of activeEmployees) {
      expect(state.compProfiles[employee.id]).toBeDefined();

      const statutoryContext = getEmployeeStatutoryAssignmentContext(
        employee,
        state.statutoryProfileTemplates,
        state.employeeStatutoryAssignments,
        DEMO_DATASET_CONTRACT.defaultMarchPayrollPeriod.start,
        DEMO_DATASET_CONTRACT.defaultMarchPayrollPeriod.end
      );

      expect(statutoryContext.assignment).toBeTruthy();
      expect(statutoryContext.readiness).toBe("ready");
      expect(statutoryContext.missingRequiredFields).toHaveLength(0);
    }
  });

  it("generates 10 payroll entries for the default March payroll flow after demo seeding", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();
    seedDemoData(usePayrollStore.getState());

    const store = usePayrollStore.getState();
    const runId = store.createPayrollRun(
      DEMO_DATASET_CONTRACT.defaultMarchPayrollPeriod.start,
      DEMO_DATASET_CONTRACT.defaultMarchPayrollPeriod.end,
      "admin-user"
    );
    if (!runId) {
      throw new Error("Expected local payroll run creation to succeed.");
    }
    store.generatePayrollEntries(runId, "admin-user");
    await flushPersistedAppData();

    const generatedEntries = Object.values(usePayrollStore.getState().payrollEntries).filter(
      (entry) => entry.payrollRunId === runId
    );

    expect(generatedEntries).toHaveLength(DEMO_DATASET_CONTRACT.defaultMarchPayrollEntryCount);
  });

  it("heals a partially seeded canonical workspace that is missing statutory templates and assignments", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    const partial = buildDemoAppDataPayload();
    partial.demoDataBootstrapped = false;
    partial.statutoryProfileTemplates = {};
    partial.employeeStatutoryAssignments = {};
    storage.setItem(APP_DATA_STORAGE_KEY, JSON.stringify(partial));
    storage.setItem.mockClear();

    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();
    seedDemoData(usePayrollStore.getState());
    await flushPersistedAppData();

    const state = usePayrollStore.getState();
    expect(state.demoDataBootstrapped).toBe(true);
    expect(Object.keys(state.employees)).toHaveLength(DEMO_DATASET_CONTRACT.totalEmployees);
    expect(Object.keys(state.payrollRuns)).toHaveLength(DEMO_DATASET_CONTRACT.historicalPayrollRunCount);
    expect(Object.keys(state.statutoryProfileTemplates)).toHaveLength(3);
    expect(Object.keys(state.employeeStatutoryAssignments)).toHaveLength(11);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });

  it("preserves existing local custom data while filling missing canonical demo slices", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    const partial = buildDemoAppDataPayload();
    partial.demoDataBootstrapped = false;
    partial.statutoryProfileTemplates = {
      "custom-template": {
        id: "custom-template",
        name: "Custom Local Template",
        jurisdictionLabel: "Local Sandbox",
        code: "CUSTOM-LOCAL",
        status: "draft",
        effectiveFrom: "2026-03-01",
        effectiveTo: null,
        requiredEmployeeFields: [],
        rules: [],
        notes: "Preserve me.",
      },
    };
    partial.employeeStatutoryAssignments = {};
    partial.payrollRuns["run-custom-local"] = {
      id: "run-custom-local",
      periodStart: "2026-03-01",
      periodEnd: "2026-03-31",
      status: "draft",
      createdAt: "2026-03-01T09:00:00.000Z",
      updatedAt: "2026-03-01T09:00:00.000Z",
    };
    storage.setItem(APP_DATA_STORAGE_KEY, JSON.stringify(partial));

    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();
    seedDemoData(usePayrollStore.getState());
    await flushPersistedAppData();

    const state = usePayrollStore.getState();
    expect(state.payrollRuns["run-custom-local"]).toBeDefined();
    expect(state.statutoryProfileTemplates["custom-template"]).toBeDefined();
    expect(Object.keys(state.statutoryProfileTemplates)).toHaveLength(4);
    expect(Object.keys(state.employeeStatutoryAssignments)).toHaveLength(11);
  });

  it("upgrades the legacy five-person seeded workspace to the new default demo dataset", async () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });

    storage.setItem(
      APP_DATA_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        demoDataBootstrapped: true,
        employees: {
          "1": {
            id: "1",
            name: "Alice Johnson",
            email: "alice@example.com",
            status: "active",
            department: "Engineering",
            role: "Senior Engineer",
            startDate: "2024-03-18",
            endDate: null,
          },
          "2": {
            id: "2",
            name: "Bob Smith",
            email: "bob@example.com",
            status: "active",
            department: "Product",
            role: "Product Manager",
            startDate: "2024-07-01",
            endDate: null,
          },
          "3": {
            id: "3",
            name: "Charlie Brown",
            email: "charlie@example.com",
            status: "inactive",
            department: "Design",
            role: "UI Designer",
            startDate: "2025-01-15",
            endDate: "2025-12-20",
          },
          "4": {
            id: "4",
            name: "Diana Prince",
            email: "diana@example.com",
            status: "active",
            department: "Engineering",
            role: "Frontend Dev",
            startDate: "2026-03-10",
            endDate: null,
          },
          "5": {
            id: "5",
            name: "Ethan Hunt",
            email: "ethan@example.com",
            status: "active",
            department: "Operations",
            role: "Ops Lead",
            startDate: "2026-03-24",
            endDate: null,
          },
        },
        compProfiles: {},
        deductions: {},
        payrollRuns: {},
        payrollEntries: {},
        statutoryProfileTemplates: {},
        employeeStatutoryAssignments: {},
        auditLogs: [],
      })
    );

    usePayrollStore.getState().hydrateAppData();
    await waitForAppDataHydration();
    seedDemoData(usePayrollStore.getState());
    await flushPersistedAppData();

    const state = usePayrollStore.getState();
    expect(Object.keys(state.employees)).toHaveLength(DEMO_DATASET_CONTRACT.totalEmployees);
    expect(Object.keys(state.compProfiles)).toHaveLength(DEMO_DATASET_CONTRACT.activeEmployees);
    expect(Object.keys(state.payrollRuns)).toHaveLength(DEMO_DATASET_CONTRACT.historicalPayrollRunCount);
  });
});
