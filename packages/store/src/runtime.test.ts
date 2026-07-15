import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePayrollStore } from "./index";
import {
  configurePayrollPersistenceAdapter,
  createEmptyPersistedAppSnapshot,
  createEmptyPersistedSettingsSnapshot,
  createLocalDemoPersistenceAdapter,
  LOCAL_DEMO_RUNTIME_CAPABILITIES,
  resetPayrollPersistenceAdapter,
  type PayrollPersistenceAdapter,
} from "./runtime";
import {
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PERSONAL_SETTINGS,
  SETTINGS_STORAGE_KEY,
} from "./settings";
import { APP_DATA_STORAGE_KEY } from "./app-data";
import { normalizeEmployeeRecord } from "./employee-record";
import { seedDemoData } from "../../../apps/web/src/lib/demo-seed";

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
    payrollRuns: {},
    payrollEntries: {},
    statutoryProfileTemplates: {},
    employeeStatutoryAssignments: {},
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

async function waitForHydration() {
  await vi.waitFor(() => {
    const state = usePayrollStore.getState();
    expect(state.appDataHydrated).toBe(true);
    expect(state.settingsHydrated).toBe(true);
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

describe("runtime persistence seam", () => {
  beforeEach(() => {
    resetPayrollPersistenceAdapter();
    resetStoreState();
  });

  afterEach(() => {
    resetPayrollPersistenceAdapter();
    vi.unstubAllGlobals();
  });

  it("keeps local-demo persistence behavior through the adapter seam", () => {
    const storage = localStorageMock();
    vi.stubGlobal("window", { localStorage: storage });
    const adapter = createLocalDemoPersistenceAdapter();

    const appSnapshot = {
      ...createEmptyPersistedAppSnapshot(),
      demoDataBootstrapped: true,
      employees: {
        "emp-1": normalizeEmployeeRecord({
          id: "emp-1",
          legalFirstName: "Alice",
          legalLastName: "Johnson",
          workEmail: "alice@example.com",
          status: "active",
          department: "Engineering",
          role: "Senior Engineer",
          startDate: "2024-01-01",
        }),
      },
    };

    adapter.writeAppData(appSnapshot);
    adapter.writeSettings({
      organizationSettings: {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        companyName: "Hosted Demo Payroll",
      },
      personalSettings: {
        ...DEFAULT_PERSONAL_SETTINGS,
        landingPage: "employees",
      },
    });

    expect(adapter.capabilities).toEqual(LOCAL_DEMO_RUNTIME_CAPABILITIES);
    expect(adapter.readAppData()).toEqual(appSnapshot);
    expect(adapter.readSettings()).toEqual({
      organizationSettings: {
        ...DEFAULT_ORGANIZATION_SETTINGS,
        companyName: "Hosted Demo Payroll",
      },
      personalSettings: {
        ...DEFAULT_PERSONAL_SETTINGS,
        landingPage: "employees",
      },
    });
    expect(storage.getItem(APP_DATA_STORAGE_KEY)).toBeTruthy();
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBeTruthy();
  });

  it("hydrates store state from a configured hosted read-only adapter", async () => {
    const hostedAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-readonly-staging",
        workspaceSource: "firestore-staging",
        canMutateData: false,
        canAcknowledgeAlerts: false,
        readOnlyReason: "Public staging is read-only.",
        authStatus: "anonymous",
        accessState: "public-demo",
        currentUser: null,
        currentWorkspaceId: "public-demo",
        currentWorkspaceLabel: null,
        currentWorkspaceRole: null,
      },
      readAppData: async () => ({
        ...createEmptyPersistedAppSnapshot(),
        demoDataBootstrapped: true,
        employees: {
          "emp-1": normalizeEmployeeRecord({
            id: "emp-1",
            legalFirstName: "Farah",
            legalLastName: "Khan",
            workEmail: "farah@example.com",
            status: "active",
            department: "People",
            role: "People Ops",
            startDate: "2024-01-01",
          }),
        },
      }),
      writeAppData: vi.fn(),
      readSettings: async () => ({
        organizationSettings: {
          ...DEFAULT_ORGANIZATION_SETTINGS,
          companyName: "Firebase Staging",
        },
        personalSettings: {
          ...DEFAULT_PERSONAL_SETTINGS,
          landingPage: "statutory-profiles",
        },
      }),
      writeSettings: vi.fn(),
    };

    configurePayrollPersistenceAdapter(hostedAdapter);

    const store = usePayrollStore.getState();
    store.hydrateAppData();
    store.hydrateSettings();
    await waitForHydration();

    const hydratedState = usePayrollStore.getState();
    expect(hydratedState.runtimeCapabilities).toEqual(hostedAdapter.capabilities);
    expect(hydratedState.runtimeLoadError).toBeNull();
    expect(hydratedState.organizationSettings.companyName).toBe("Firebase Staging");
    expect(hydratedState.personalSettings.landingPage).toBe("statutory-profiles");
    expect(hydratedState.employees["emp-1"].legalFirstName).toBe("Farah");
  });

  it("blocks mutating actions when the runtime is read-only", async () => {
    const writeAppData = vi.fn();
    const writeSettings = vi.fn();
    const hostedAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-readonly-staging",
        workspaceSource: "firestore-staging",
        canMutateData: false,
        canAcknowledgeAlerts: false,
        readOnlyReason: "Public staging is read-only.",
        authStatus: "anonymous",
        accessState: "public-demo",
        currentUser: null,
        currentWorkspaceId: "public-demo",
        currentWorkspaceLabel: null,
        currentWorkspaceRole: null,
      },
      readAppData: async () => ({
        ...createEmptyPersistedAppSnapshot(),
        employees: {
          "emp-1": normalizeEmployeeRecord({
            id: "emp-1",
            legalFirstName: "Alice",
            legalLastName: "Johnson",
            workEmail: "alice@example.com",
            status: "active",
            department: "Engineering",
            role: "Developer",
            startDate: "2024-01-01",
          }),
        },
      }),
      writeAppData,
      readSettings: async () => ({
        ...createEmptyPersistedSettingsSnapshot(),
      }),
      writeSettings,
    };

    configurePayrollPersistenceAdapter(hostedAdapter);
    usePayrollStore.setState((state) => {
      state.alerts["alert-1"] = {
        id: "alert-1",
        type: "negative-net",
        severity: "critical",
        entityId: "emp-1",
        entityType: "employee",
        message: "Negative net",
        acknowledged: false,
      };
    });

    const store = usePayrollStore.getState();
    store.hydrateAppData();
    store.hydrateSettings();
    await waitForHydration();

    const blockedRunId = store.createPayrollRun("2026-03-01", "2026-03-31", "admin");
    const blockedTemplateId = store.createStatutoryProfileTemplate(
      {
        name: "Blocked Template",
        jurisdictionLabel: "Blocked",
        code: "BLOCKED",
        status: "draft",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
        requiredEmployeeFields: [],
        rules: [],
        notes: null,
      },
      "admin"
    );
    store.updateEmployee("emp-1", { department: "Finance" }, "admin");
    store.updateOrganizationSettings({ companyName: "Mutated" }, "admin");
    store.acknowledgeAlert("alert-1", "admin");

    const state = usePayrollStore.getState();
    expect(blockedRunId).toBeNull();
    expect(blockedTemplateId).toBeNull();
    expect(state.employees["emp-1"].department).toBe("Engineering");
    expect(state.organizationSettings.companyName).toBe(DEFAULT_ORGANIZATION_SETTINGS.companyName);
    expect(state.alerts["alert-1"].acknowledged).toBe(false);
    expect(state.auditLogs).toHaveLength(0);
    expect(writeAppData).not.toHaveBeenCalled();
    expect(writeSettings).not.toHaveBeenCalled();
  });

  it("does not bootstrap the browser demo seed in firebase read-only staging mode", async () => {
    const hostedAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-readonly-staging",
        workspaceSource: "firestore-staging",
        canMutateData: false,
        canAcknowledgeAlerts: false,
        readOnlyReason: "Public staging is read-only.",
        authStatus: "anonymous",
        accessState: "public-demo",
        currentUser: null,
        currentWorkspaceId: "public-demo",
        currentWorkspaceLabel: null,
        currentWorkspaceRole: null,
      },
      readAppData: async () => createEmptyPersistedAppSnapshot(),
      writeAppData: vi.fn(),
      readSettings: async () => createEmptyPersistedSettingsSnapshot(),
      writeSettings: vi.fn(),
    };

    configurePayrollPersistenceAdapter(hostedAdapter);

    const store = usePayrollStore.getState();
    store.hydrateAppData();
    store.hydrateSettings();
    await waitForHydration();
    seedDemoData(usePayrollStore.getState());

    const state = usePayrollStore.getState();
    expect(Object.keys(state.employees)).toHaveLength(0);
    expect(state.demoDataBootstrapped).toBe(false);
  });

  it("does not bootstrap the browser demo seed when firebase-auth is serving the anonymous public demo", async () => {
    const authPublicAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-auth",
        workspaceSource: "firestore-public-demo",
        canMutateData: false,
        canAcknowledgeAlerts: false,
        readOnlyReason: "Sign in to access your private workspace.",
        authStatus: "anonymous",
        accessState: "public-demo",
        currentUser: null,
        currentWorkspaceId: "public-demo",
        currentWorkspaceLabel: "Public demo",
        currentWorkspaceRole: null,
      },
      readAppData: async () => createEmptyPersistedAppSnapshot(),
      writeAppData: vi.fn(),
      readSettings: async () => createEmptyPersistedSettingsSnapshot(),
      writeSettings: vi.fn(),
    };

    configurePayrollPersistenceAdapter(authPublicAdapter);

    const store = usePayrollStore.getState();
    store.hydrateAppData();
    store.hydrateSettings();
    await waitForHydration();
    seedDemoData(usePayrollStore.getState());

    const state = usePayrollStore.getState();
    expect(state.runtimeCapabilities.accessState).toBe("public-demo");
    expect(Object.keys(state.employees)).toHaveLength(0);
    expect(state.demoDataBootstrapped).toBe(false);
  });

  it("hydrates authenticated workspace capabilities for firebase-auth mode", async () => {
    const workspaceAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-auth",
        workspaceSource: "firestore-private-workspace",
        canMutateData: true,
        canAcknowledgeAlerts: true,
        readOnlyReason: null,
        authStatus: "authenticated",
        accessState: "workspace-editable",
        currentUser: {
          uid: "owner-1",
          email: "nilhan@gmail.com",
          displayName: "Nilhan",
        },
        currentWorkspaceId: "user-owner-1",
        currentWorkspaceLabel: "Personal Workspace",
        currentWorkspaceRole: "owner",
      },
      readAppData: async () => ({
        ...createEmptyPersistedAppSnapshot(),
        demoDataBootstrapped: true,
        employees: {
          "emp-1": normalizeEmployeeRecord({
            id: "emp-1",
            legalFirstName: "Owner",
            legalLastName: "Member",
            workEmail: "owner@example.com",
            status: "active",
            department: "Operations",
            role: "Admin",
            startDate: "2024-01-01",
          }),
        },
      }),
      writeAppData: vi.fn(),
      readSettings: async () => ({
        organizationSettings: {
          ...DEFAULT_ORGANIZATION_SETTINGS,
          companyName: "Private Workspace",
        },
        personalSettings: DEFAULT_PERSONAL_SETTINGS,
      }),
      writeSettings: vi.fn(),
    };

    configurePayrollPersistenceAdapter(workspaceAdapter);

    const store = usePayrollStore.getState();
    store.hydrateAppData();
    store.hydrateSettings();
    await waitForHydration();

    const hydratedState = usePayrollStore.getState();
    expect(hydratedState.runtimeCapabilities).toEqual(workspaceAdapter.capabilities);
    expect(hydratedState.runtimeCapabilities.currentWorkspaceId).toBe("user-owner-1");
    expect(hydratedState.runtimeCapabilities.currentWorkspaceRole).toBe("owner");
    expect(hydratedState.organizationSettings.companyName).toBe("Private Workspace");
  });

  it("ignores stale hydrate results after a newer workspace session takes over", async () => {
    const staleAppData = deferred<ReturnType<typeof createEmptyPersistedAppSnapshot>>();
    const staleSettings = deferred<ReturnType<typeof createEmptyPersistedSettingsSnapshot>>();

    const staleAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-auth",
        workspaceSource: "firestore-public-demo",
        canMutateData: false,
        canAcknowledgeAlerts: false,
        readOnlyReason: "Sign in to access your private workspace.",
        authStatus: "anonymous",
        accessState: "public-demo",
        currentUser: null,
        currentWorkspaceId: "public-demo",
        currentWorkspaceLabel: "Public demo",
        currentWorkspaceRole: null,
      },
      readAppData: () => staleAppData.promise,
      writeAppData: vi.fn(),
      readSettings: () => staleSettings.promise,
      writeSettings: vi.fn(),
    };

    const freshAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-auth",
        workspaceSource: "firestore-private-workspace",
        canMutateData: true,
        canAcknowledgeAlerts: true,
        readOnlyReason: null,
        authStatus: "authenticated",
        accessState: "workspace-editable",
        currentUser: {
          uid: "qa-user",
          email: "qa@example.com",
          displayName: "QA User",
        },
        currentWorkspaceId: "user-qa-user",
        currentWorkspaceLabel: "Personal Workspace",
        currentWorkspaceRole: "owner",
      },
      readAppData: async () => ({
        ...createEmptyPersistedAppSnapshot(),
        employees: {
          "emp-fresh": normalizeEmployeeRecord({
            id: "emp-fresh",
            legalFirstName: "Persisted",
            legalLastName: "User",
            workEmail: "persisted@example.com",
            status: "active",
            department: "QA",
            role: "Analyst",
            startDate: "2026-03-01",
          }),
        },
      }),
      writeAppData: vi.fn(),
      readSettings: async () => ({
        organizationSettings: {
          ...DEFAULT_ORGANIZATION_SETTINGS,
          companyName: "Authenticated Workspace",
        },
        personalSettings: DEFAULT_PERSONAL_SETTINGS,
      }),
      writeSettings: vi.fn(),
    };

    configurePayrollPersistenceAdapter(staleAdapter);
    const store = usePayrollStore.getState();
    const staleHydrateAppData = store.hydrateAppData({
      shouldApply: () => false,
    });
    const staleHydrateSettings = store.hydrateSettings({
      shouldApply: () => false,
    });

    configurePayrollPersistenceAdapter(freshAdapter);
    await Promise.all([
      usePayrollStore.getState().hydrateAppData(),
      usePayrollStore.getState().hydrateSettings(),
    ]);

    staleAppData.resolve(createEmptyPersistedAppSnapshot());
    staleSettings.resolve(createEmptyPersistedSettingsSnapshot());
    await Promise.all([staleHydrateAppData, staleHydrateSettings]);

    const hydratedState = usePayrollStore.getState();
    expect(hydratedState.runtimeCapabilities).toEqual(freshAdapter.capabilities);
    expect(hydratedState.organizationSettings.companyName).toBe("Authenticated Workspace");
    expect(hydratedState.employees["emp-fresh"].legalFirstName).toBe("Persisted");
    expect(hydratedState.employees["emp-fresh"].department).toBe("QA");
  });

  it("flushPendingPersistence waits for queued snapshot writes to finish", async () => {
    const firstWrite = deferred<void>();
    const secondWrite = deferred<void>();
    const writeAppData = vi
      .fn<PayrollPersistenceAdapter["writeAppData"]>()
      .mockImplementationOnce(() => firstWrite.promise)
      .mockImplementationOnce(() => secondWrite.promise);

    const workspaceAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-auth",
        workspaceSource: "firestore-private-workspace",
        canMutateData: true,
        canAcknowledgeAlerts: true,
        readOnlyReason: null,
        authStatus: "authenticated",
        accessState: "workspace-editable",
        currentUser: {
          uid: "owner-1",
          email: "owner@example.com",
          displayName: "Owner",
        },
        currentWorkspaceId: "user-owner-1",
        currentWorkspaceLabel: "Personal Workspace",
        currentWorkspaceRole: "owner",
      },
      readAppData: async () => createEmptyPersistedAppSnapshot(),
      writeAppData,
      readSettings: async () => createEmptyPersistedSettingsSnapshot(),
      writeSettings: vi.fn(),
    };

    configurePayrollPersistenceAdapter(workspaceAdapter);

    usePayrollStore.setState((state) => {
      state.employees["emp-1"] = normalizeEmployeeRecord({
        id: "emp-1",
        legalFirstName: "Owner",
        legalLastName: "Member",
        workEmail: "owner@example.com",
        status: "active",
        department: "Operations",
        role: "Admin",
        startDate: "2024-01-01",
      });
    });

    const store = usePayrollStore.getState();
    store.updateEmployee("emp-1", { department: "Finance" }, "owner-1");
    store.updateEmployee("emp-1", { role: "Lead" }, "owner-1");
    const flushPromise = store.flushPendingPersistence();

    await Promise.resolve();

    expect(usePayrollStore.getState().pendingPersistenceCount).toBe(2);
    expect(usePayrollStore.getState().runtimePersistenceStatus).toBe("persisting");
    expect(writeAppData).toHaveBeenCalledTimes(1);

    firstWrite.resolve();
    await vi.waitFor(() => {
      expect(writeAppData).toHaveBeenCalledTimes(2);
    });
    expect(usePayrollStore.getState().pendingPersistenceCount).toBe(1);

    secondWrite.resolve();
    await flushPromise;

    const state = usePayrollStore.getState();
    expect(state.pendingPersistenceCount).toBe(0);
    expect(state.runtimePersistenceStatus).toBe("idle");
    expect(state.employees["emp-1"].department).toBe("Finance");
    expect(state.employees["emp-1"].role).toBe("Lead");
    expect(state.lastPersistedAt).toBeTruthy();
  });
});
