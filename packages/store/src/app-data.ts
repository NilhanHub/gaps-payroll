import type {
  PersistedAppDataPayload,
  PayrollStoreState,
} from "./types";
import { normalizeEmployeeRecord } from "./employee-record";

export const APP_DATA_STORAGE_KEY = "demo-payroll:app-data";
export const APP_DATA_SCHEMA_VERSION = 3;

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type PersistedAppSlices = Pick<
  PayrollStoreState,
  | "employees"
  | "compProfiles"
  | "deductions"
  | "payrollRuns"
  | "payrollEntries"
  | "statutoryProfileTemplates"
  | "employeeStatutoryAssignments"
  | "auditLogs"
> & {
  demoDataBootstrapped: boolean;
};

function looksLikeLegacyFivePersonDemoSeed(
  normalizedEmployees: PersistedAppSlices["employees"],
  parsed: Partial<PersistedAppDataPayload>
) {
  const employeeIds = Object.keys(normalizedEmployees).sort();
  if (employeeIds.length !== 5 || employeeIds.join(",") !== "1,2,3,4,5") {
    return false;
  }

  const hasLegacyIdentityShape = employeeIds.every((id) => {
    const employee = normalizedEmployees[id];
    return (
      employee.employeeNumber === `EMP-${id}` &&
      employee.workEmail.endsWith("@example.com")
    );
  });

  if (!hasLegacyIdentityShape) {
    return false;
  }

  const statutoryTemplates = Object.keys(parsed.statutoryProfileTemplates ?? {});
  const statutoryAssignments = Object.keys(parsed.employeeStatutoryAssignments ?? {});

  return statutoryTemplates.length === 0 && statutoryAssignments.length === 0;
}

function getBrowserStorage(): StorageLike | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage;
}

export function createEmptyPersistedAppData(): PersistedAppSlices {
  return {
    employees: {},
    compProfiles: {},
    deductions: {},
    payrollRuns: {},
    payrollEntries: {},
    statutoryProfileTemplates: {},
    employeeStatutoryAssignments: {},
    auditLogs: [],
    demoDataBootstrapped: false,
  };
}

export function normalizePersistedAppPayload(
  parsed: Partial<PersistedAppDataPayload> | null | undefined
): PersistedAppSlices | null {
  if (!parsed) {
    return null;
  }

  if (
    parsed.version !== 1 &&
    parsed.version !== 2 &&
    parsed.version !== APP_DATA_SCHEMA_VERSION
  ) {
    return null;
  }

  const normalizedEmployees = Object.fromEntries(
    Object.entries(parsed.employees ?? {}).map(([id, employee]) => [
      id,
      normalizeEmployeeRecord(employee as Parameters<typeof normalizeEmployeeRecord>[0]),
    ])
  );

  if (looksLikeLegacyFivePersonDemoSeed(normalizedEmployees, parsed)) {
    return null;
  }

  return {
    employees: normalizedEmployees,
    compProfiles: parsed.compProfiles ?? {},
    deductions: parsed.deductions ?? {},
    payrollRuns: parsed.payrollRuns ?? {},
    payrollEntries: parsed.payrollEntries ?? {},
    statutoryProfileTemplates: parsed.statutoryProfileTemplates ?? {},
    employeeStatutoryAssignments: parsed.employeeStatutoryAssignments ?? {},
    auditLogs: parsed.auditLogs ?? [],
    demoDataBootstrapped: parsed.demoDataBootstrapped ?? false,
  };
}

export function serializePersistedAppData(payload: PersistedAppSlices): PersistedAppDataPayload {
  return {
    version: APP_DATA_SCHEMA_VERSION,
    ...payload,
  };
}

export function readPersistedAppData(
  storage: StorageLike | null = getBrowserStorage()
): PersistedAppSlices | null {
  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(APP_DATA_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    return normalizePersistedAppPayload(JSON.parse(raw) as Partial<PersistedAppDataPayload>);
  } catch {
    return null;
  }
}

export function writePersistedAppData(
  payload: PersistedAppSlices,
  storage: StorageLike | null = getBrowserStorage()
) {
  if (!storage) {
    return;
  }

  storage.setItem(
    APP_DATA_STORAGE_KEY,
    JSON.stringify(serializePersistedAppData(payload))
  );
}
