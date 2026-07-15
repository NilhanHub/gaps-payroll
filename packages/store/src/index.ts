import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type {
  Deduction,
  Employee,
  OrganizationSettings,
  PayrollEntryDeductionSnapshot,
  PayrollHydrationOptions,
  PayrollRun,
  PayrollStore,
  PayrollRuntimeCapabilities,
  StatutoryProfileTemplate,
  StatutoryRule,
} from './types';
import { calculateConfiguredDeductionAmount, calculatePayroll } from '@demo-payroll/core';
import {
  createEmptyPersistedAppData,
} from './app-data';
import {
  getEmployeeDisplayName,
  mergeEmployeeUpdates,
  normalizeEmployeeRecord,
  summarizeEmployeeUpdates,
} from './employee-record';
import {
  calculateEmployeeStatutorySnapshot,
  formatStatutoryRequiredField,
  getEmployeeStatutoryAssignmentContext,
  hasTemplateHistoricalUsage,
  normalizeEmployeeStatutoryAssignment,
  normalizeStatutoryProfileTemplate,
} from "./statutory";
import {
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PERSONAL_SETTINGS,
  resetOrganizationSettingsTab as resetOrganizationSettingsTabHelper,
  resetPersonalSettingsTab as resetPersonalSettingsTabHelper,
} from './settings';
import {
  getPayrollPersistenceAdapter,
  LOCAL_DEMO_RUNTIME_CAPABILITIES,
  type PayrollPersistenceAdapter,
} from "./runtime";

function toDayValue(date: string) {
  return new Date(`${date}T00:00:00Z`).getTime();
}

function employeeIsEligibleForRun(
  employee: Employee,
  run: PayrollRun,
  inclusionRule: OrganizationSettings['employeeInclusionRule']
) {
  const runStart = toDayValue(run.periodStart);
  const runEnd = toDayValue(run.periodEnd);
  const employeeStart = toDayValue(employee.startDate);
  const employeeEnd = employee.endDate ? toDayValue(employee.endDate) : null;

  if (employeeStart > runEnd) {
    return false;
  }

  if (employeeEnd !== null && employeeEnd < runStart) {
    return false;
  }

  if (inclusionRule === 'active-only') {
    return employee.status === 'active';
  }

  return employee.status === 'active' || (employeeEnd !== null && employeeEnd >= runStart);
}

function roundCurrency(value: number, precision: number) {
  return Number(value.toFixed(precision));
}

function grossPayForPeriod(
  baseSalary: number,
  payFrequency: 'monthly' | 'biweekly',
  precision: number
) {
  const divisor = payFrequency === 'biweekly' ? 26 : 12;
  return roundCurrency(baseSalary / divisor, precision);
}

function deductionAmountForPeriod(
  deduction: Deduction,
  grossPay: number,
  precision: number
) {
  return calculateConfiguredDeductionAmount(
    grossPay,
    {
      type: deduction.type,
      value: deduction.amount,
    },
    precision
  );
}

function buildVoluntaryDeductionBreakdown(
  deductions: Deduction[],
  grossPay: number,
  precision: number
): PayrollEntryDeductionSnapshot[] {
  return deductions.map((deduction) => ({
    id: `snapshot-${deduction.id}`,
    name: deduction.name,
    amount: deductionAmountForPeriod(deduction, grossPay, precision),
    classification: "voluntary",
    payer: "employee",
    sourceType: deduction.frequency,
    sourceDeductionId: deduction.id,
  }));
}

function summarizeStatutoryTemplateChanges(updates: Partial<StatutoryProfileTemplate>) {
  const keys = Object.keys(updates).filter((key) => key !== "id");
  return keys.length > 0 ? keys.join(", ") : "metadata";
}

function buildTemplateCode(name: string) {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 20) || "STATUTORY";
}

function createDefaultStatutoryRule(order: number): StatutoryRule {
  return {
    id: crypto.randomUUID(),
    label: `Rule ${order}`,
    category: "income-tax",
    calculationType: "percentage",
    basis: "gross-pay",
    employeeShare: 0,
    employerShare: 0,
    thresholdAmount: null,
    capAmount: null,
    roundingPrecision: 2,
    withholdingOrder: order,
    appliesToEmploymentTypes: null,
    minimumAge: null,
    maximumAge: null,
    brackets: null,
  };
}

function canTransitionRunStatus(
  currentStatus: PayrollRun['status'],
  nextStatus: PayrollRun['status']
) {
  const allowedTransitions: Record<PayrollRun['status'], PayrollRun['status'][]> = {
    draft: ['review'],
    review: ['approved'],
    approved: ['completed'],
    completed: [],
  };

  return allowedTransitions[currentStatus].includes(nextStatus);
}

function summarizeChangedKeys<T extends Record<string, unknown>>(previous: T, next: T) {
  return (Object.keys(next) as (keyof T)[]).filter((key) => previous[key] !== next[key]);
}

function runtimeCapabilitiesEqual(
  left: PayrollRuntimeCapabilities,
  right: PayrollRuntimeCapabilities
) {
  return (
    left.runtimeMode === right.runtimeMode &&
    left.workspaceSource === right.workspaceSource &&
    left.canMutateData === right.canMutateData &&
    left.canAcknowledgeAlerts === right.canAcknowledgeAlerts &&
    left.readOnlyReason === right.readOnlyReason &&
    left.authStatus === right.authStatus &&
    left.accessState === right.accessState &&
    left.currentWorkspaceId === right.currentWorkspaceId &&
    left.currentWorkspaceLabel === right.currentWorkspaceLabel &&
    left.currentWorkspaceRole === right.currentWorkspaceRole &&
    left.currentUser?.uid === right.currentUser?.uid &&
    left.currentUser?.email === right.currentUser?.email &&
    left.currentUser?.displayName === right.currentUser?.displayName &&
    left.currentUser?.photoURL === right.currentUser?.photoURL
  );
}

function buildPersistenceScopeKey(capabilities: PayrollRuntimeCapabilities) {
  return [
    capabilities.runtimeMode,
    capabilities.workspaceSource,
    capabilities.authStatus,
    capabilities.currentUser?.uid ?? "anonymous",
    capabilities.currentWorkspaceId ?? "no-workspace",
  ].join("::");
}

export const usePayrollStore = create<PayrollStore>()(
  immer((set, get) => {
    const syncRuntimeCapabilitiesFromAdapter = () => {
      const capabilities = getPayrollPersistenceAdapter().capabilities;
      if (!runtimeCapabilitiesEqual(get().runtimeCapabilities, capabilities)) {
        set((state) => {
          state.runtimeCapabilities = capabilities;
        });
      }
      return capabilities;
    };

    const setRuntimeLoadError = (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to load payroll workspace.";
      set((state) => {
        state.runtimeLoadError = message;
      });
    };

    let persistenceChain = Promise.resolve();
    let pendingPersistenceCount = 0;

    const captureSettingsSnapshot = () => {
      const state = get();
      return {
        organizationSettings: state.organizationSettings,
        personalSettings: state.personalSettings,
      };
    };

    const captureAppDataSnapshot = () => {
      const state = get();
      return {
        employees: state.employees,
        compProfiles: state.compProfiles,
        deductions: state.deductions,
        payrollRuns: state.payrollRuns,
        payrollEntries: state.payrollEntries,
        statutoryProfileTemplates: state.statutoryProfileTemplates,
        employeeStatutoryAssignments: state.employeeStatutoryAssignments,
        auditLogs: state.auditLogs,
        demoDataBootstrapped: state.demoDataBootstrapped,
      };
    };

    const queuePersistenceSnapshot = ({
      appData = false,
      settings = false,
    }: {
      appData?: boolean;
      settings?: boolean;
    }) => {
      if (!appData && !settings) {
        return Promise.resolve();
      }

      const adapter = getPayrollPersistenceAdapter();
      const scopeKey = buildPersistenceScopeKey(syncRuntimeCapabilitiesFromAdapter());
      const appDataSnapshot = appData ? captureAppDataSnapshot() : null;
      const settingsSnapshot = settings ? captureSettingsSnapshot() : null;

      pendingPersistenceCount += 1;
      set((state) => {
        state.pendingPersistenceCount = pendingPersistenceCount;
        state.runtimePersistenceStatus = "persisting";
        state.runtimePersistenceError = null;
      });

      const runJob = async () => {
        if (scopeKey !== buildPersistenceScopeKey(syncRuntimeCapabilitiesFromAdapter())) {
          return null;
        }

        if (settingsSnapshot) {
          await Promise.resolve(adapter.writeSettings(settingsSnapshot));
        }

        if (appDataSnapshot) {
          await Promise.resolve(adapter.writeAppData(appDataSnapshot));
        }

        return new Date().toISOString();
      };

      const job = persistenceChain.then(runJob, runJob);
      persistenceChain = job.then(
        () => undefined,
        () => undefined
      );

      return job.then(
        (persistedAt) => {
          pendingPersistenceCount = Math.max(0, pendingPersistenceCount - 1);
          set((state) => {
            state.pendingPersistenceCount = pendingPersistenceCount;
            state.runtimePersistenceStatus = pendingPersistenceCount > 0 ? "persisting" : "idle";
            if (persistedAt) {
              state.lastPersistedAt = persistedAt;
              state.runtimePersistenceError = null;
            }
          });
        },
        (error) => {
          pendingPersistenceCount = Math.max(0, pendingPersistenceCount - 1);
          const message =
            error instanceof Error ? error.message : "Failed to persist payroll workspace data.";
          set((state) => {
            state.pendingPersistenceCount = pendingPersistenceCount;
            state.runtimePersistenceStatus = pendingPersistenceCount > 0 ? "persisting" : "error";
            state.runtimePersistenceError = message;
          });
          setRuntimeLoadError(error);
          throw error;
        }
      );
    };

    const withHandledPersistenceRejection = <T,>(promise: Promise<T>) => {
      void promise.catch(() => {});
      return promise;
    };

    const persistAppDataSnapshot = () =>
      withHandledPersistenceRejection(queuePersistenceSnapshot({ appData: true }));

    const persistWorkspaceSnapshots = ({
      appData = false,
      settings = false,
    }: {
      appData?: boolean;
      settings?: boolean;
    }) => withHandledPersistenceRejection(queuePersistenceSnapshot({ appData, settings }));

    const canMutate = () => syncRuntimeCapabilitiesFromAdapter().canMutateData;
    const canAcknowledgeAlerts = () => syncRuntimeCapabilitiesFromAdapter().canAcknowledgeAlerts;
    const loadSnapshot = async <TSnapshot>(
      reader: (adapter: PayrollPersistenceAdapter) => Promise<TSnapshot | null> | TSnapshot | null,
      onLoaded: (snapshot: TSnapshot | null, capabilities: PayrollRuntimeCapabilities) => void,
      onError: (capabilities: PayrollRuntimeCapabilities) => void,
      options?: PayrollHydrationOptions
    ) => {
      const adapter = getPayrollPersistenceAdapter();
      const capabilities = syncRuntimeCapabilitiesFromAdapter();
      try {
        const snapshot = await Promise.resolve(reader(adapter));
        if (options?.shouldApply && !options.shouldApply()) {
          return;
        }
        onLoaded(snapshot, capabilities);
      } catch (error) {
        if (options?.shouldApply && !options.shouldApply()) {
          return;
        }
        setRuntimeLoadError(error);
        onError(capabilities);
      }
    };

    return ({
    // Initial State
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

    // Actions
    setEmployees: (employees) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        for (const emp of employees) {
          state.employees[emp.id] = normalizeEmployeeRecord(emp);
        }
      });
      persistAppDataSnapshot();
    },

    setDeductions: (deductions) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        for (const deduction of deductions) {
          state.deductions[deduction.id] = deduction;
        }
      });
      persistAppDataSnapshot();
    },

    setPayrollRuns: (runs) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        for (const run of runs) {
          state.payrollRuns[run.id] = run;
        }
      });
      persistAppDataSnapshot();
    },

    setPayrollEntries: (entries) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        for (const entry of entries) {
          state.payrollEntries[entry.id] = entry;
        }
      });
      persistAppDataSnapshot();
    },

    setStatutoryProfileTemplates: (templates) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        for (const template of templates) {
          state.statutoryProfileTemplates[template.id] = normalizeStatutoryProfileTemplate(template);
        }
      });
      persistAppDataSnapshot();
    },

    setEmployeeStatutoryAssignments: (assignments) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        for (const assignment of assignments) {
          state.employeeStatutoryAssignments[assignment.id] = normalizeEmployeeStatutoryAssignment(
            assignment
          );
        }
      });
      persistAppDataSnapshot();
    },

    createEmployee: async (employeeInput, userId) => {
      if (!canMutate()) {
        return null;
      }

      const id = crypto.randomUUID();

      set((state) => {
        const employee = normalizeEmployeeRecord({
          id,
          employeeNumber: employeeInput.employeeNumber,
          legalFirstName: employeeInput.legalFirstName,
          legalLastName: employeeInput.legalLastName,
          preferredName: null,
          workEmail: employeeInput.workEmail,
          personalEmail: null,
          phone: null,
          status: "active",
          department: employeeInput.department,
          division: null,
          role: employeeInput.role,
          jobLevel: employeeInput.jobLevel,
          managerEmployeeId: null,
          workLocation: null,
          employmentType: "full-time",
          standardHoursPerWeek: 40,
          startDate: employeeInput.startDate,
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
        });

        state.employees[id] = employee;
        state.compProfiles[id] = {
          employeeId: id,
          baseSalary: 0,
          payFrequency: state.organizationSettings.defaultPayFrequency,
          currency: state.organizationSettings.defaultCompCurrency,
        };
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: "CREATE_EMPLOYEE",
          entityId: id,
          entityType: "employee",
          changeSummary: `Created employee ${employee.employeeNumber} (${getEmployeeDisplayName(employee)}).`,
        });
      });

      await persistAppDataSnapshot();
      return id;
    },

    updateEmployee: (id, updates, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        if (state.employees[id]) {
          const previous = state.employees[id];
          const updated = mergeEmployeeUpdates(previous, updates);
          state.employees[id] = updated;
          
          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'UPDATE_EMPLOYEE',
            entityId: id,
            entityType: 'employee',
            changeSummary: `Updated employee ${previous.employeeNumber} (${previous.legalFirstName} ${previous.legalLastName}): ${summarizeEmployeeUpdates(previous, updates)}`,
          });
        }
      });
      persistAppDataSnapshot();
    },

    updateCompProfile: (employeeId, updates, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const current = state.compProfiles[employeeId] || {
          employeeId,
          baseSalary: 0,
          payFrequency: state.organizationSettings.defaultPayFrequency,
          currency: state.organizationSettings.defaultCompCurrency
        };
        
        state.compProfiles[employeeId] = { ...current, ...updates };
        
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: 'UPDATE_COMP_PROFILE',
          entityId: employeeId,
          entityType: 'comp-profile',
          changeSummary: `Updated compensation for employee ${employeeId}: ${JSON.stringify(updates)}`,
        });
      });
      persistAppDataSnapshot();
    },

    createStatutoryProfileTemplate: (template, userId) => {
      if (!canMutate()) {
        return null;
      }
      const id = crypto.randomUUID();
      const normalizedTemplate = normalizeStatutoryProfileTemplate({
        ...template,
        id,
      });

      set((state) => {
        state.statutoryProfileTemplates[id] = normalizedTemplate;
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: "CREATE_STATUTORY_TEMPLATE",
          entityId: id,
          entityType: "statutory-profile-template",
          changeSummary: `Created statutory profile ${normalizedTemplate.name}.`,
        });
      });
      persistAppDataSnapshot();
      return id;
    },

    updateStatutoryProfileTemplate: (id, updates, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const current = state.statutoryProfileTemplates[id];
        if (!current) {
          return;
        }

        const next = normalizeStatutoryProfileTemplate({
          ...current,
          ...updates,
          rules: updates.rules ?? current.rules,
        });

        state.statutoryProfileTemplates[id] = next;
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: "UPDATE_STATUTORY_TEMPLATE",
          entityId: id,
          entityType: "statutory-profile-template",
          changeSummary: `Updated statutory template ${next.name}: ${summarizeStatutoryTemplateChanges(updates)}.`,
        });
      });
      persistAppDataSnapshot();
    },

    archiveStatutoryProfileTemplate: (id, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const template = state.statutoryProfileTemplates[id];
        if (!template) {
          return;
        }

        template.status = "archived";
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: "ARCHIVE_STATUTORY_TEMPLATE",
          entityId: id,
          entityType: "statutory-profile-template",
          changeSummary: `Archived statutory profile ${template.name}.`,
        });
      });
      persistAppDataSnapshot();
    },

    duplicateStatutoryProfileTemplate: (id, userId) => {
      if (!canMutate()) {
        return null;
      }
      const current = get().statutoryProfileTemplates[id];
      if (!current) {
        return null;
      }

      const duplicateId = crypto.randomUUID();
      const duplicate = normalizeStatutoryProfileTemplate({
        ...current,
        id: duplicateId,
        name: `${current.name} Copy`,
        code: `${buildTemplateCode(current.code)}-COPY`,
        status: "draft",
        rules:
          current.rules.length > 0
            ? current.rules.map((rule) => ({
                ...rule,
                id: crypto.randomUUID(),
              }))
            : [createDefaultStatutoryRule(1)],
      });

      set((state) => {
        state.statutoryProfileTemplates[duplicateId] = duplicate;
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: "DUPLICATE_STATUTORY_TEMPLATE",
          entityId: duplicateId,
          entityType: "statutory-profile-template",
          changeSummary: `Duplicated statutory profile ${current.name} into ${duplicate.name}.`,
        });
      });
      persistAppDataSnapshot();
      return duplicateId;
    },

    deleteStatutoryProfileTemplate: (id, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const template = state.statutoryProfileTemplates[id];
        if (!template) {
          return;
        }

        const hasAssignments = Object.values(state.employeeStatutoryAssignments).some(
          (assignment) => assignment.statutoryProfileTemplateId === id
        );
        const hasHistoricalUsage = hasTemplateHistoricalUsage(id, state.payrollEntries);
        if (hasAssignments || hasHistoricalUsage || template.status !== "draft") {
          return;
        }

        delete state.statutoryProfileTemplates[id];
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: "DELETE_STATUTORY_TEMPLATE",
          entityId: id,
          entityType: "statutory-profile-template",
          changeSummary: `Deleted draft statutory profile ${template.name}.`,
        });
      });
      persistAppDataSnapshot();
    },

    upsertEmployeeStatutoryAssignment: (employeeId, assignment, userId) => {
      if (!canMutate()) {
        return null;
      }
      const assignmentId = crypto.randomUUID();
      set((state) => {
        for (const existingId of Object.keys(state.employeeStatutoryAssignments)) {
          if (state.employeeStatutoryAssignments[existingId].employeeId === employeeId) {
            delete state.employeeStatutoryAssignments[existingId];
          }
        }

        state.employeeStatutoryAssignments[assignmentId] = normalizeEmployeeStatutoryAssignment({
          ...assignment,
          id: assignmentId,
          employeeId,
        });

        const employee = state.employees[employeeId];
        const template = state.statutoryProfileTemplates[assignment.statutoryProfileTemplateId];
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: "ASSIGN_STATUTORY_TEMPLATE",
          entityId: assignmentId,
          entityType: "employee-statutory-assignment",
          changeSummary: `Assigned statutory profile ${template?.name ?? assignment.statutoryProfileTemplateId} to ${employee?.employeeNumber ?? employeeId}.`,
        });
      });
      persistAppDataSnapshot();
      return assignmentId;
    },

    clearEmployeeStatutoryAssignment: (employeeId, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const employee = state.employees[employeeId];
        let removed = false;
        for (const existingId of Object.keys(state.employeeStatutoryAssignments)) {
          if (state.employeeStatutoryAssignments[existingId].employeeId === employeeId) {
            delete state.employeeStatutoryAssignments[existingId];
            removed = true;
          }
        }

        if (!removed) {
          return;
        }

        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: "CLEAR_STATUTORY_ASSIGNMENT",
          entityId: employeeId,
          entityType: "employee-statutory-assignment",
          changeSummary: `Cleared statutory profile assignment for ${employee?.employeeNumber ?? employeeId}.`,
        });
      });
      persistAppDataSnapshot();
    },

    createPayrollRun: (periodStart, periodEnd, userId) => {
      if (!canMutate()) {
        return null;
      }
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      set((state) => {
        state.payrollRuns[id] = {
          id,
          periodStart,
          periodEnd,
          status: 'draft',
          createdAt: now,
          updatedAt: now,
        };
        
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: 'CREATE_PAYROLL_RUN',
          entityId: id,
          entityType: 'payroll-run',
            changeSummary: `Created payroll run for period ${periodStart} to ${periodEnd}`,
        });
      });
      persistAppDataSnapshot();
      return id;
    },

    generatePayrollEntries: (runId, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const run = state.payrollRuns[runId];
        if (!run) return;
        
        // Lock: only draft runs can be computed
        if (run.status !== 'draft') {
          console.warn(`Attempted to compute locked run ${runId}`);
          return;
        }

        const now = new Date().toISOString();

        // Clear existing entries for this run
        const entryIdsToDelete = Object.keys(state.payrollEntries).filter(
          (id) => state.payrollEntries[id].payrollRunId === runId
        );
        for (const id of entryIdsToDelete) {
          delete state.payrollEntries[id];
        }

        // Generate new entries for all active employees
        const employees = Object.values(state.employees).filter((employee) =>
          employeeIsEligibleForRun(employee, run, state.organizationSettings.employeeInclusionRule)
        );
        
        for (const emp of employees) {
          const comp = state.compProfiles[emp.id] || {
            baseSalary: 0,
            payFrequency: state.organizationSettings.defaultPayFrequency,
            currency: state.organizationSettings.defaultCompCurrency,
          };
          const grossPay = grossPayForPeriod(
            comp.baseSalary,
            comp.payFrequency,
            state.organizationSettings.grossRoundingPrecision
          );

          const recurringDeductions = Object.values(state.deductions).filter(
            (deduction) => deduction.employeeId === emp.id && deduction.frequency === 'recurring'
          );
          const oneTimeDeductions = Object.values(state.deductions).filter(
            (deduction) =>
              deduction.employeeId === emp.id &&
              deduction.frequency === 'one-time' &&
              (state.organizationSettings.autoApplyPendingOneTimeDeductions
                ? deduction.status === 'pending' || deduction.appliedPayrollRunId === runId
                : deduction.appliedPayrollRunId === runId)
          );
          const applicableDeductions = [...recurringDeductions, ...oneTimeDeductions];
          const voluntaryDeductionBreakdown = buildVoluntaryDeductionBreakdown(
            applicableDeductions,
            grossPay,
            state.organizationSettings.deductionRoundingPrecision
          );
          const totalVoluntaryDeductions = voluntaryDeductionBreakdown.reduce(
            (sum, lineItem) => sum + lineItem.amount,
            0
          );

          const statutoryContext = getEmployeeStatutoryAssignmentContext(
            emp,
            state.statutoryProfileTemplates,
            state.employeeStatutoryAssignments,
            run.periodStart,
            run.periodEnd
          );

          let totalEmployeeStatutoryDeductions = 0;
          let totalEmployerStatutoryContributions = 0;
          let statutoryBreakdown: PayrollEntryDeductionSnapshot[] = [];

          if (!statutoryContext.assignment) {
            if (state.organizationSettings.enableMissingStatutoryAlerts) {
              const alertId = `missing-statutory-profile:${runId}:${emp.id}`;
              state.alerts[alertId] = {
                id: alertId,
                type: "missing-statutory-profile",
                severity: state.organizationSettings.statutoryAlertSeverity,
                entityId: emp.id,
                entityType: "employee",
                message: `Active employee ${getEmployeeDisplayName(emp)} is missing a statutory profile assignment.`,
                acknowledged: false,
              };
            }
          } else if (statutoryContext.missingRequiredFields.length > 0) {
            if (state.organizationSettings.enableIncompleteStatutoryAlerts) {
              const alertId = `incomplete-statutory-profile:${runId}:${emp.id}`;
              state.alerts[alertId] = {
                id: alertId,
                type: "incomplete-statutory-profile",
                severity: state.organizationSettings.statutoryAlertSeverity,
                entityId: emp.id,
                entityType: "employee",
                message: `${getEmployeeDisplayName(emp)} is missing ${statutoryContext.missingRequiredFields
                  .map(formatStatutoryRequiredField)
                  .join(", ")} for statutory profile ${statutoryContext.template?.name}.`,
                acknowledged: false,
              };
            }
          } else if (statutoryContext.template) {
            const statutorySnapshot = calculateEmployeeStatutorySnapshot({
              employee: emp,
              template: statutoryContext.template,
              grossPay,
              taxableGross: grossPay,
              runDate: run.periodEnd,
              defaultPrecision: state.organizationSettings.deductionRoundingPrecision,
            });

            totalEmployeeStatutoryDeductions = statutorySnapshot.employeeDeductionsTotal;
            totalEmployerStatutoryContributions = statutorySnapshot.employerContributionsTotal;
            statutoryBreakdown = statutorySnapshot.lineItems.map((lineItem) => ({
              id: `${runId}:${emp.id}:${lineItem.id}`,
              name: lineItem.label,
              amount: lineItem.amount,
              classification: "statutory",
              payer: lineItem.payer,
              sourceType: "statutory-profile",
              sourceStatutoryTemplateId: lineItem.templateId,
              sourceStatutoryRuleId: lineItem.ruleId,
              category: lineItem.category,
            }));
          }

          const deductionBreakdown = [...voluntaryDeductionBreakdown, ...statutoryBreakdown];

          const result = calculatePayroll(
            grossPay,
            deductionBreakdown
              .filter((lineItem) => lineItem.payer === "employee")
              .map((lineItem) => ({
              id: lineItem.id,
              name: lineItem.name,
              type: 'fixed' as const,
              value: lineItem.amount,
              })),
            [] // Adjustments logic is deferred or empty for MVP baseline
          );

          const entryId = crypto.randomUUID();
          state.payrollEntries[entryId] = {
            id: entryId,
            payrollRunId: runId,
            employeeId: emp.id,
            grossPay: result.grossPay,
            netPay: result.netPay,
            totalDeductions: result.totalDeductions,
            totalVoluntaryDeductions,
            totalEmployeeStatutoryDeductions,
            totalEmployerStatutoryContributions,
            deductionBreakdown,
            status: run.status
          };

          for (const deduction of oneTimeDeductions) {
            if (deduction.status === 'pending') {
              state.deductions[deduction.id] = {
                ...deduction,
                status: 'applied',
                appliedPayrollRunId: runId,
                appliedAt: now,
              };
            }
          }
        }

        run.updatedAt = now;

        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: 'GENERATE_PAYROLL_ENTRIES',
          entityId: runId,
          entityType: 'payroll-run',
          changeSummary: `Generated payroll entries for run ${runId} with voluntary and statutory snapshots.`,
        });
      });
      persistAppDataSnapshot();
    },

    updateRunStatus: (runId, status, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        if (state.payrollRuns[runId]) {
          const oldStatus = state.payrollRuns[runId].status;
          if (!canTransitionRunStatus(oldStatus, status)) {
            console.warn(`Attempted invalid run status transition ${oldStatus} -> ${status} for ${runId}`);
            return;
          }

          state.payrollRuns[runId].status = status;
          state.payrollRuns[runId].updatedAt = new Date().toISOString();

          // Sync entry statuses
          for (const entryId in state.payrollEntries) {
            if (state.payrollEntries[entryId].payrollRunId === runId) {
              state.payrollEntries[entryId].status = status;
            }
          }

          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'UPDATE_RUN_STATUS',
            entityId: runId,
            entityType: 'payroll-run',
            changeSummary: `Updated payroll run ${runId} status from ${oldStatus} to ${status}`,
          });
        }
      });
      persistAppDataSnapshot();
    },

    updatePayrollEntry: (id, updates, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const entry = state.payrollEntries[id];
        if (entry) {
          // Lock: only draft entries can be mutated
          if (entry.status !== 'draft') {
            console.warn(`Attempted to mutate locked payroll entry ${id}`);
            return;
          }

          state.payrollEntries[id] = { ...entry, ...updates };
          
          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'UPDATE_PAYROLL_ENTRY',
            entityId: id,
            entityType: 'payroll-entry',
            changeSummary: `Updated payroll entry ${id}: ${JSON.stringify(updates)}`,
          });
        }
      });
      persistAppDataSnapshot();
    },

    acknowledgeAlert: (id, userId) => {
      if (!canAcknowledgeAlerts()) {
        return;
      }
      set((state) => {
        if (state.alerts[id]) {
          state.alerts[id].acknowledged = true;
          
          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'ACKNOWLEDGE_ALERT',
            entityId: id,
            entityType: 'alert',
            changeSummary: `Acknowledged alert ${id}`,
          });
        }
      });
      persistAppDataSnapshot();
    },

    updateOrganizationSettings: (updates, userId = 'system') => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const previous = { ...state.organizationSettings };
        const next = { ...state.organizationSettings, ...updates };
        const changedKeys = summarizeChangedKeys(previous, next);

        state.organizationSettings = next;

        if (changedKeys.length > 0 && next.logSettingsChanges) {
          const summary = changedKeys
            .slice(0, 4)
            .map((key) => `${String(key)}=${JSON.stringify(next[key])}`)
            .join(', ');

          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'UPDATE_ORGANIZATION_SETTINGS',
            entityId: 'organization-settings',
            entityType: 'settings',
            changeSummary: `Updated organization settings: ${summary}`,
          });
        }
      });

      persistWorkspaceSnapshots({ settings: true, appData: true });
    },

    updatePersonalSettings: (updates, userId = 'system') => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const previous = { ...state.personalSettings };
        const next = { ...state.personalSettings, ...updates };
        const changedKeys = summarizeChangedKeys(previous, next);

        state.personalSettings = next;

        if (changedKeys.length > 0 && state.organizationSettings.logSettingsChanges) {
          const summary = changedKeys
            .slice(0, 4)
            .map((key) => `${String(key)}=${JSON.stringify(next[key])}`)
            .join(', ');

          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'UPDATE_PERSONAL_SETTINGS',
            entityId: 'personal-settings',
            entityType: 'settings',
            changeSummary: `Updated personal settings: ${summary}`,
          });
        }
      });

      persistWorkspaceSnapshots({ settings: true, appData: true });
    },

    resetSettingsTab: (scope, tab, userId = 'system') => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        if (scope === 'organization') {
          const previous = { ...state.organizationSettings };
          state.organizationSettings = resetOrganizationSettingsTabHelper(
            state.organizationSettings,
            tab as Parameters<typeof resetOrganizationSettingsTabHelper>[1]
          );
          const changedKeys = summarizeChangedKeys(previous, state.organizationSettings);
          if (changedKeys.length > 0 && state.organizationSettings.logSettingsChanges) {
            state.auditLogs.push({
              id: crypto.randomUUID(),
              timestamp: new Date().toISOString(),
              userId,
              action: 'RESET_SETTINGS_TAB',
              entityId: 'organization-settings',
              entityType: 'settings',
              changeSummary: `Reset organization settings tab ${tab}`,
            });
          }
          return;
        }

        const previous = { ...state.personalSettings };
        state.personalSettings = resetPersonalSettingsTabHelper(
          state.personalSettings,
          tab as Parameters<typeof resetPersonalSettingsTabHelper>[1]
        );
        const changedKeys = summarizeChangedKeys(previous, state.personalSettings);
        if (changedKeys.length > 0 && state.organizationSettings.logSettingsChanges) {
          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'RESET_SETTINGS_TAB',
            entityId: 'personal-settings',
            entityType: 'settings',
            changeSummary: `Reset personal settings tab ${tab}`,
          });
        }
      });

      persistWorkspaceSnapshots({ settings: true, appData: true });
    },

    resetAllSettings: (scope = 'all', userId = 'system') => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        if (scope === 'all' || scope === 'organization') {
          state.organizationSettings = DEFAULT_ORGANIZATION_SETTINGS;
        }

        if (scope === 'all' || scope === 'personal') {
          state.personalSettings = DEFAULT_PERSONAL_SETTINGS;
        }

        if (state.organizationSettings.logSettingsChanges) {
          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'RESET_ALL_SETTINGS',
            entityId: scope === 'all' ? 'all-settings' : `${scope}-settings`,
            entityType: 'settings',
            changeSummary: `Reset ${scope} settings to defaults`,
          });
        }
      });

      persistWorkspaceSnapshots({ settings: true, appData: true });
    },

    hydrateAppData: (options) => {
      return loadSnapshot(
        (adapter) => adapter.readAppData(),
        (snapshot, capabilities) => {
          set((state) => {
            const resolvedSnapshot = snapshot ?? createEmptyPersistedAppData();
            state.employees = resolvedSnapshot.employees;
            state.compProfiles = resolvedSnapshot.compProfiles;
            state.deductions = resolvedSnapshot.deductions;
            state.payrollRuns = resolvedSnapshot.payrollRuns;
            state.payrollEntries = resolvedSnapshot.payrollEntries;
            state.statutoryProfileTemplates = resolvedSnapshot.statutoryProfileTemplates;
            state.employeeStatutoryAssignments = resolvedSnapshot.employeeStatutoryAssignments;
            state.auditLogs = resolvedSnapshot.auditLogs;
            state.demoDataBootstrapped = resolvedSnapshot.demoDataBootstrapped;
            state.appDataHydrated = true;
            state.runtimeCapabilities = capabilities;
          });
        },
        (capabilities) => {
          set((state) => {
            const resolvedSnapshot = createEmptyPersistedAppData();
            state.employees = resolvedSnapshot.employees;
            state.compProfiles = resolvedSnapshot.compProfiles;
            state.deductions = resolvedSnapshot.deductions;
            state.payrollRuns = resolvedSnapshot.payrollRuns;
            state.payrollEntries = resolvedSnapshot.payrollEntries;
            state.statutoryProfileTemplates = resolvedSnapshot.statutoryProfileTemplates;
            state.employeeStatutoryAssignments = resolvedSnapshot.employeeStatutoryAssignments;
            state.auditLogs = resolvedSnapshot.auditLogs;
            state.demoDataBootstrapped = resolvedSnapshot.demoDataBootstrapped;
            state.appDataHydrated = true;
            state.runtimeCapabilities = capabilities;
          });
        },
        options
      );
    },

    hydrateSettings: (options) => {
      return loadSnapshot(
        (adapter) => adapter.readSettings(),
        (snapshot, capabilities) => {
          set((state) => {
            if (snapshot) {
              state.organizationSettings = snapshot.organizationSettings;
              state.personalSettings = snapshot.personalSettings;
            }
            state.settingsHydrated = true;
            state.runtimeCapabilities = capabilities;
          });
        },
        (capabilities) => {
          set((state) => {
            state.organizationSettings = DEFAULT_ORGANIZATION_SETTINGS;
            state.personalSettings = DEFAULT_PERSONAL_SETTINGS;
            state.settingsHydrated = true;
            state.runtimeCapabilities = capabilities;
          });
        },
        options
      );
    },

    persistAppData: () => {
      return persistAppDataSnapshot();
    },

    applyPersistedAppSnapshot: (snapshot) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        state.employees = snapshot.employees;
        state.compProfiles = snapshot.compProfiles;
        state.deductions = snapshot.deductions;
        state.payrollRuns = snapshot.payrollRuns;
        state.payrollEntries = snapshot.payrollEntries;
        state.statutoryProfileTemplates = snapshot.statutoryProfileTemplates;
        state.employeeStatutoryAssignments = snapshot.employeeStatutoryAssignments;
        state.auditLogs = snapshot.auditLogs;
        state.demoDataBootstrapped = snapshot.demoDataBootstrapped;
      });
      persistAppDataSnapshot();
    },

    markDemoDataBootstrapped: () => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        state.demoDataBootstrapped = true;
      });
      persistAppDataSnapshot();
    },

    flushPendingPersistence: () => persistenceChain,

    createDeduction: (employeeId: string, deduction, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const id = crypto.randomUUID();
        state.deductions[id] = {
          ...deduction,
          id,
          employeeId,
          ...(deduction.frequency === 'one-time' ? { status: 'pending' as const } : {}),
        };
        
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          userId,
          action: 'CREATE_DEDUCTION',
          entityId: id,
          entityType: 'deduction',
          changeSummary: `Created ${deduction.frequency} deduction ${deduction.name} for employee ${employeeId}`,
        });
      });
      persistAppDataSnapshot();
    },

    updateDeduction: (id, updates, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        if (state.deductions[id]) {
          state.deductions[id] = { ...state.deductions[id], ...updates };
          
          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'UPDATE_DEDUCTION',
            entityId: id,
            entityType: 'deduction',
            changeSummary: `Updated deduction ${id}: ${JSON.stringify(updates)}`,
          });
        }
      });
      persistAppDataSnapshot();
    },

    deleteDeduction: (id, userId) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        if (state.deductions[id]) {
          const name = state.deductions[id].name;
          const employeeId = state.deductions[id].employeeId;
          delete state.deductions[id];
          
          state.auditLogs.push({
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            userId,
            action: 'DELETE_DEDUCTION',
            entityId: id,
            entityType: 'deduction',
            changeSummary: `Deleted deduction ${name} for employee ${employeeId}`,
          });
        }
      });
      persistAppDataSnapshot();
    },

    appendAuditLog: (event) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        state.auditLogs.push({
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          ...event,
        });
      });
      persistAppDataSnapshot();
    },

    seedAuditLogs: (events) => {
      if (!canMutate()) {
        return;
      }
      set((state) => {
        const existingIds = new Set(state.auditLogs.map((event) => event.id));

        for (const event of events) {
          if (existingIds.has(event.id)) {
            continue;
          }

          state.auditLogs.push(event);
          existingIds.add(event.id);
        }

        state.auditLogs.sort(
          (left, right) => new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime()
        );
      });
      persistAppDataSnapshot();
    },
  });
})
);

export * from './types';
export * from './app-data';
export * from './settings';
export * from './employee-record';
export * from "./statutory";
export * from "./runtime";
