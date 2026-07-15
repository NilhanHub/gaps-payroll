import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getEmployeeDisplayName, normalizeEmployeeRecord, usePayrollStore } from './index';
import { DEFAULT_ORGANIZATION_SETTINGS, DEFAULT_PERSONAL_SETTINGS } from './settings';
import {
  configurePayrollPersistenceAdapter,
  createEmptyPersistedAppSnapshot,
  createEmptyPersistedSettingsSnapshot,
  LOCAL_DEMO_RUNTIME_CAPABILITIES,
  resetPayrollPersistenceAdapter,
  type PayrollPersistenceAdapter,
} from './runtime';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

describe('Audited Mutators', () => {
  beforeEach(() => {
    resetPayrollPersistenceAdapter();
    // Reset store state before each test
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
  });

  afterEach(() => {
    resetPayrollPersistenceAdapter();
  });

  it('should emit an audit log when an employee is updated', () => {
    const store = usePayrollStore.getState();
    
    // Setup
    usePayrollStore.setState((state) => {
      state.employees['emp-1'] = normalizeEmployeeRecord({
        id: 'emp-1',
        legalFirstName: 'John',
        legalLastName: 'Doe',
        workEmail: 'john@example.com',
        status: 'active',
        department: 'Engineering',
        role: 'Developer',
        startDate: '2025-01-01',
        endDate: null,
      });
    });

    // Act
    store.updateEmployee('emp-1', { legalLastName: 'Smith' }, 'admin-1');

    // Assert
    const updatedStore = usePayrollStore.getState();
    expect(getEmployeeDisplayName(updatedStore.employees['emp-1'])).toBe('John Smith');
    expect(updatedStore.auditLogs).toHaveLength(1);
    expect(updatedStore.auditLogs[0].action).toBe('UPDATE_EMPLOYEE');
    expect(updatedStore.auditLogs[0].userId).toBe('admin-1');
    expect(updatedStore.auditLogs[0].changeSummary).toContain('EMP-1');
    expect(updatedStore.auditLogs[0].changeSummary).toContain('legalLastName');
    expect(updatedStore.auditLogs[0].changeSummary).toContain('Smith');
  });

  it("should create an employee, seed a starter compensation profile, and emit an audit event", async () => {
    const store = usePayrollStore.getState();

    const employeeId = await store.createEmployee(
      {
        employeeNumber: "emp-900",
        legalFirstName: "Maya",
        legalLastName: "Cole",
        workEmail: "maya@example.com",
        department: "Operations",
        role: "Payroll Lead",
        jobLevel: "manager",
        startDate: "2026-03-20",
      },
      "owner-1"
    );

    const updatedStore = usePayrollStore.getState();
    expect(employeeId).toBeTruthy();
    if (!employeeId) {
      throw new Error("Expected employee creation to succeed.");
    }
    expect(updatedStore.employees[employeeId]).toMatchObject({
      employeeNumber: "EMP-900",
      legalFirstName: "Maya",
      legalLastName: "Cole",
      workEmail: "maya@example.com",
      department: "Operations",
      role: "Payroll Lead",
      jobLevel: "manager",
      status: "active",
      employmentType: "full-time",
      standardHoursPerWeek: 40,
    });
    expect(updatedStore.compProfiles[employeeId]).toMatchObject({
      employeeId,
      baseSalary: 0,
      payFrequency: "monthly",
      currency: "USD",
    });
    expect(updatedStore.auditLogs.at(-1)?.action).toBe("CREATE_EMPLOYEE");
    expect(updatedStore.auditLogs.at(-1)?.userId).toBe("owner-1");
  });

  it("waits for employee creation persistence before resolving", async () => {
    const appWrite = deferred<void>();
    const adapter: PayrollPersistenceAdapter = {
      capabilities: LOCAL_DEMO_RUNTIME_CAPABILITIES,
      readAppData: async () => createEmptyPersistedAppSnapshot(),
      writeAppData: vi.fn(() => appWrite.promise),
      readSettings: async () => createEmptyPersistedSettingsSnapshot(),
      writeSettings: vi.fn(),
    };
    configurePayrollPersistenceAdapter(adapter);

    const store = usePayrollStore.getState();
    let resolvedEmployeeId: string | null | undefined;
    const createPromise = store.createEmployee(
      {
        employeeNumber: "emp-777",
        legalFirstName: "Durable",
        legalLastName: "Worker",
        workEmail: "durable@example.com",
        department: "QA",
        role: "Verifier",
        jobLevel: "individual",
        startDate: "2026-03-21",
      },
      "owner-1"
    );

    void Promise.resolve(createPromise).then((employeeId) => {
      resolvedEmployeeId = employeeId;
    });
    await Promise.resolve();

    expect(usePayrollStore.getState().runtimePersistenceStatus).toBe("persisting");
    expect(usePayrollStore.getState().pendingPersistenceCount).toBe(1);
    expect(resolvedEmployeeId).toBeUndefined();

    appWrite.resolve();
    const employeeId = await createPromise;

    expect(employeeId).toBeTruthy();
    expect(usePayrollStore.getState().runtimePersistenceStatus).toBe("idle");
    expect(usePayrollStore.getState().pendingPersistenceCount).toBe(0);
    expect(usePayrollStore.getState().lastPersistedAt).toBeTruthy();
  });

  it("blocks employee creation when runtime capabilities are read-only", async () => {
    const readOnlyAdapter: PayrollPersistenceAdapter = {
      capabilities: {
        runtimeMode: "firebase-auth",
        workspaceSource: "firestore-private-workspace",
        canMutateData: false,
        canAcknowledgeAlerts: false,
        readOnlyReason: "View only",
        authStatus: "authenticated",
        accessState: "workspace-readonly",
        currentUser: {
          uid: "viewer-1",
          email: "viewer@example.com",
          displayName: "View Only",
        },
        currentWorkspaceId: "user-viewer-1",
        currentWorkspaceLabel: "Personal Workspace",
        currentWorkspaceRole: "viewer",
      },
      readAppData: async () => createEmptyPersistedAppSnapshot(),
      writeAppData: vi.fn(),
      readSettings: async () => createEmptyPersistedSettingsSnapshot(),
      writeSettings: vi.fn(),
    };

    configurePayrollPersistenceAdapter(readOnlyAdapter);

    const store = usePayrollStore.getState();
    const employeeId = await store.createEmployee(
      {
        employeeNumber: "emp-901",
        legalFirstName: "Blocked",
        legalLastName: "User",
        workEmail: "blocked@example.com",
        department: "Operations",
        role: "Viewer",
        jobLevel: "individual",
        startDate: "2026-03-20",
      },
      "viewer-1"
    );

    const updatedStore = usePayrollStore.getState();
    expect(employeeId).toBeNull();
    expect(Object.keys(updatedStore.employees)).toHaveLength(0);
    expect(Object.keys(updatedStore.compProfiles)).toHaveLength(0);
    expect(updatedStore.auditLogs).toHaveLength(0);
  });

  it('should emit an audit log when a compensation profile is updated', () => {
    const store = usePayrollStore.getState();
    
    // Setup
    usePayrollStore.setState((state) => {
      state.compProfiles['emp-1'] = {
        employeeId: 'emp-1',
        baseSalary: 50000,
        payFrequency: 'monthly',
        currency: 'USD',
      };
    });

    // Act
    store.updateCompProfile('emp-1', { baseSalary: 60000 }, 'admin-1');

    // Assert
    const updatedStore = usePayrollStore.getState();
    expect(updatedStore.compProfiles['emp-1'].baseSalary).toBe(60000);
    expect(updatedStore.auditLogs).toHaveLength(1);
    expect(updatedStore.auditLogs[0].action).toBe('UPDATE_COMP_PROFILE');
    expect(updatedStore.auditLogs[0].userId).toBe('admin-1');
    expect(updatedStore.auditLogs[0].changeSummary).toContain('60000');
  });

  it('should emit an audit log when a payroll run is created', () => {
    const store = usePayrollStore.getState();

    // Act
    const runId = store.createPayrollRun('2026-03-01', '2026-03-31', 'admin-2');
    if (!runId) {
      throw new Error("Expected local payroll run creation to succeed.");
    }

    // Assert
    const updatedStore = usePayrollStore.getState();
    expect(updatedStore.payrollRuns[runId]).toBeDefined();
    expect(updatedStore.auditLogs).toHaveLength(1);
    expect(updatedStore.auditLogs[0].action).toBe('CREATE_PAYROLL_RUN');
    expect(updatedStore.auditLogs[0].userId).toBe('admin-2');
    expect(updatedStore.auditLogs[0].changeSummary).toContain('2026-03-01');
  });

  it('should emit an audit log when a payroll entry is updated', () => {
    const store = usePayrollStore.getState();
    
    // Setup
    usePayrollStore.setState((state) => {
      state.payrollEntries['ent-1'] = {
        id: 'ent-1',
        payrollRunId: 'run-1',
        employeeId: 'emp-1',
        grossPay: 5000,
        netPay: 4000,
        totalDeductions: 1000,
        totalVoluntaryDeductions: 1000,
        totalEmployeeStatutoryDeductions: 0,
        totalEmployerStatutoryContributions: 0,
        deductionBreakdown: [],
        status: 'draft',
      };
    });

    // Act
    store.updatePayrollEntry('ent-1', { netPay: 4100 }, 'admin-1');

    // Assert
    const updatedStore = usePayrollStore.getState();
    expect(updatedStore.payrollEntries['ent-1'].netPay).toBe(4100);
    expect(updatedStore.auditLogs).toHaveLength(1);
    expect(updatedStore.auditLogs[0].action).toBe('UPDATE_PAYROLL_ENTRY');
    expect(updatedStore.auditLogs[0].userId).toBe('admin-1');
    expect(updatedStore.auditLogs[0].changeSummary).toContain('4100');
  });

  it('should emit an audit log when an alert is acknowledged', () => {
    const store = usePayrollStore.getState();
    
    // Setup
    usePayrollStore.setState((state) => {
      state.alerts['alt-1'] = {
        id: 'alt-1',
        type: 'negative-net',
        severity: 'critical',
        entityId: 'ent-1',
        entityType: 'payroll-entry',
        message: 'Negative net pay',
        acknowledged: false,
      };
    });

    // Act
    store.acknowledgeAlert('alt-1', 'admin-3');

    // Assert
    const updatedStore = usePayrollStore.getState();
    expect(updatedStore.alerts['alt-1'].acknowledged).toBe(true);
    expect(updatedStore.auditLogs).toHaveLength(1);
    expect(updatedStore.auditLogs[0].action).toBe('ACKNOWLEDGE_ALERT');
    expect(updatedStore.auditLogs[0].userId).toBe('admin-3');
  });

  it('should generate entries only for employees eligible in the run period and include recurring deduction snapshots', () => {
    const store = usePayrollStore.getState();

    usePayrollStore.setState((state) => {
      state.employees['emp-1'] = normalizeEmployeeRecord({
        id: 'emp-1',
        legalFirstName: 'Alice',
        legalLastName: 'Johnson',
        workEmail: 'alice@example.com',
        status: 'active',
        department: 'Engineering',
        role: 'Senior Engineer',
        startDate: '2024-03-18',
        endDate: null,
      });
      state.employees['emp-2'] = normalizeEmployeeRecord({
        id: 'emp-2',
        legalFirstName: 'Diana',
        legalLastName: 'Prince',
        workEmail: 'diana@example.com',
        status: 'active',
        department: 'Engineering',
        role: 'Frontend Developer',
        startDate: '2026-03-10',
        endDate: null,
      });
      state.compProfiles['emp-1'] = {
        employeeId: 'emp-1',
        baseSalary: 120000,
        payFrequency: 'monthly',
        currency: 'USD',
      };
      state.compProfiles['emp-2'] = {
        employeeId: 'emp-2',
        baseSalary: 95000,
        payFrequency: 'monthly',
        currency: 'USD',
      };
      state.deductions['ded-1'] = {
        id: 'ded-1',
        employeeId: 'emp-1',
        name: 'Health Insurance',
        amount: 250,
        type: 'fixed',
        frequency: 'recurring',
      };
      state.payrollRuns['run-jan'] = {
        id: 'run-jan',
        periodStart: '2026-01-01',
        periodEnd: '2026-01-31',
        status: 'draft',
        createdAt: '2026-01-31T12:00:00.000Z',
        updatedAt: '2026-01-31T12:00:00.000Z',
      };
    });

    store.generatePayrollEntries('run-jan', 'admin-4');

    const updatedStore = usePayrollStore.getState();
    const generatedEntries = Object.values(updatedStore.payrollEntries).filter(
      (entry) => entry.payrollRunId === 'run-jan'
    );

    expect(generatedEntries).toHaveLength(1);
    expect(generatedEntries[0].employeeId).toBe('emp-1');
    expect(generatedEntries[0].grossPay).toBe(10000);
    expect(generatedEntries[0].totalDeductions).toBe(250);
    expect(generatedEntries[0].deductionBreakdown).toEqual([
      {
        id: 'snapshot-ded-1',
        name: 'Health Insurance',
        amount: 250,
        classification: 'voluntary',
        payer: 'employee',
        sourceType: 'recurring',
        sourceDeductionId: 'ded-1',
      },
    ]);
  });

  it('should consume pending one-time deductions exactly once and archive them after generation', () => {
    const store = usePayrollStore.getState();

    usePayrollStore.setState((state) => {
      state.employees['emp-1'] = normalizeEmployeeRecord({
        id: 'emp-1',
        legalFirstName: 'Bob',
        legalLastName: 'Smith',
        workEmail: 'bob@example.com',
        status: 'active',
        department: 'Product',
        role: 'Product Manager',
        startDate: '2024-07-01',
        endDate: null,
      });
      state.compProfiles['emp-1'] = {
        employeeId: 'emp-1',
        baseSalary: 100000,
        payFrequency: 'monthly',
        currency: 'USD',
      };
      state.deductions['ded-recurring'] = {
        id: 'ded-recurring',
        employeeId: 'emp-1',
        name: 'Transit Pass',
        amount: 250,
        type: 'fixed',
        frequency: 'recurring',
      };
      state.deductions['ded-onetime'] = {
        id: 'ded-onetime',
        employeeId: 'emp-1',
        name: 'Laptop Recovery',
        amount: 500,
        type: 'fixed',
        frequency: 'one-time',
        status: 'pending',
      };
      state.payrollRuns['run-mar'] = {
        id: 'run-mar',
        periodStart: '2026-03-01',
        periodEnd: '2026-03-31',
        status: 'draft',
        createdAt: '2026-03-31T12:00:00.000Z',
        updatedAt: '2026-03-31T12:00:00.000Z',
      };
      state.payrollRuns['run-apr'] = {
        id: 'run-apr',
        periodStart: '2026-04-01',
        periodEnd: '2026-04-30',
        status: 'draft',
        createdAt: '2026-04-30T12:00:00.000Z',
        updatedAt: '2026-04-30T12:00:00.000Z',
      };
    });

    store.generatePayrollEntries('run-mar', 'admin-5');

    let updatedStore = usePayrollStore.getState();
    const marchEntries = Object.values(updatedStore.payrollEntries).filter(
      (entry) => entry.payrollRunId === 'run-mar'
    );

    expect(marchEntries).toHaveLength(1);
    expect(marchEntries[0].totalDeductions).toBe(750);
    expect(marchEntries[0].deductionBreakdown).toEqual([
      {
        id: 'snapshot-ded-recurring',
        name: 'Transit Pass',
        amount: 250,
        classification: 'voluntary',
        payer: 'employee',
        sourceType: 'recurring',
        sourceDeductionId: 'ded-recurring',
      },
      {
        id: 'snapshot-ded-onetime',
        name: 'Laptop Recovery',
        amount: 500,
        classification: 'voluntary',
        payer: 'employee',
        sourceType: 'one-time',
        sourceDeductionId: 'ded-onetime',
      },
    ]);
    expect(updatedStore.deductions['ded-onetime'].status).toBe('applied');
    expect(updatedStore.deductions['ded-onetime'].appliedPayrollRunId).toBe('run-mar');
    expect(updatedStore.deductions['ded-onetime'].appliedAt).toBeTruthy();

    store.generatePayrollEntries('run-apr', 'admin-5');

    updatedStore = usePayrollStore.getState();
    const aprilEntries = Object.values(updatedStore.payrollEntries).filter(
      (entry) => entry.payrollRunId === 'run-apr'
    );

    expect(aprilEntries).toHaveLength(1);
    expect(aprilEntries[0].totalDeductions).toBe(250);
    expect(aprilEntries[0].deductionBreakdown).toEqual([
      {
        id: 'snapshot-ded-recurring',
        name: 'Transit Pass',
        amount: 250,
        classification: 'voluntary',
        payer: 'employee',
        sourceType: 'recurring',
        sourceDeductionId: 'ded-recurring',
      },
    ]);
  });

  it("hydrates historical audit logs with explicit timestamps and skips duplicates", () => {
    const store = usePayrollStore.getState();
    const seededEvents = [
      {
        id: "seed-audit-1",
        timestamp: "2026-02-28T09:00:00.000Z",
        userId: "system-seed",
        action: "CREATE_PAYROLL_RUN",
        entityId: "run-feb-2026",
        entityType: "payroll-run",
        changeSummary: "Created payroll run for period 2026-02-01 to 2026-02-28",
      },
      {
        id: "seed-audit-2",
        timestamp: "2026-02-28T10:00:00.000Z",
        userId: "system-seed",
        action: "UPDATE_RUN_STATUS",
        entityId: "run-feb-2026",
        entityType: "payroll-run",
        changeSummary: "Updated payroll run run-feb-2026 status from approved to completed",
      },
    ];

    store.seedAuditLogs(seededEvents);
    store.seedAuditLogs(seededEvents);

    const updatedStore = usePayrollStore.getState();
    expect(updatedStore.auditLogs).toHaveLength(2);
    expect(updatedStore.auditLogs[0].timestamp).toBe("2026-02-28T09:00:00.000Z");
    expect(updatedStore.auditLogs[1].timestamp).toBe("2026-02-28T10:00:00.000Z");
    expect(updatedStore.auditLogs[0].id).toBe("seed-audit-1");
    expect(updatedStore.auditLogs[1].id).toBe("seed-audit-2");
  });
});
