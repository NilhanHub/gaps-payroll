import type {
  Address,
  Employee,
  EmployeeUpdates,
  EmploymentType,
  GovernmentId,
  GovernmentIdType,
  JobLevel,
} from "./types";

type LegacyEmployeeRecord = Partial<Employee> & {
  id: string;
  name?: string;
  email?: string;
  department: string;
  role: string;
  status: Employee["status"];
  startDate: string;
  endDate?: string | null;
};

const EMPTY_GOVERNMENT_ID: GovernmentId = {
  type: null,
  value: null,
};

const EMPTY_ADDRESS: Address = {
  line1: null,
  line2: null,
  city: null,
  stateOrRegion: null,
  postalCode: null,
  countryOrRegion: null,
};

export const JOB_LEVEL_OPTIONS: JobLevel[] = [
  "intern",
  "associate",
  "individual",
  "senior",
  "lead",
  "manager",
  "senior-manager",
  "director",
  "senior-director",
  "executive",
];

export const EMPLOYMENT_TYPE_OPTIONS: EmploymentType[] = [
  "full-time",
  "part-time",
  "contract",
  "temporary",
  "intern",
];

export const GOVERNMENT_ID_TYPE_OPTIONS: GovernmentIdType[] = [
  "passport",
  "national-id",
  "residence-id",
  "tax-id",
  "other",
];

function splitLegacyName(name: string | undefined) {
  const trimmed = name?.trim() ?? "";
  if (!trimmed) {
    return {
      legalFirstName: "Unknown",
      legalLastName: "Employee",
    };
  }

  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return {
      legalFirstName: parts[0],
      legalLastName: "",
    };
  }

  return {
    legalFirstName: parts[0],
    legalLastName: parts.slice(1).join(" "),
  };
}

function normalizeEmployeeNumber(id: string, employeeNumber?: string | null) {
  if (employeeNumber && employeeNumber.trim().length > 0) {
    return employeeNumber.trim().toUpperCase();
  }

  const trimmedId = id.trim();
  if (/^emp[-_]/i.test(trimmedId)) {
    return trimmedId.toUpperCase();
  }

  return `EMP-${trimmedId}`.toUpperCase();
}

function normalizeOptionalText(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function normalizeGovernmentId(value?: Partial<GovernmentId> | null): GovernmentId {
  return {
    type: value?.type ?? null,
    value: normalizeOptionalText(value?.value),
  };
}

function normalizeAddress(value?: Partial<Address> | null): Address {
  return {
    line1: normalizeOptionalText(value?.line1),
    line2: normalizeOptionalText(value?.line2),
    city: normalizeOptionalText(value?.city),
    stateOrRegion: normalizeOptionalText(value?.stateOrRegion),
    postalCode: normalizeOptionalText(value?.postalCode),
    countryOrRegion: normalizeOptionalText(value?.countryOrRegion),
  };
}

export function normalizeEmployeeRecord(employee: LegacyEmployeeRecord): Employee {
  const legacyNameParts = splitLegacyName(employee.name);
  const legalFirstName = normalizeOptionalText(employee.legalFirstName) ?? legacyNameParts.legalFirstName;
  const legalLastName = normalizeOptionalText(employee.legalLastName) ?? legacyNameParts.legalLastName;
  const workEmail = normalizeOptionalText(employee.workEmail) ?? normalizeOptionalText(employee.email) ?? "";

  return {
    id: employee.id,
    employeeNumber: normalizeEmployeeNumber(employee.id, employee.employeeNumber),
    legalFirstName,
    legalLastName,
    preferredName: normalizeOptionalText(employee.preferredName),
    workEmail,
    personalEmail: normalizeOptionalText(employee.personalEmail),
    phone: normalizeOptionalText(employee.phone),
    status: employee.status,
    department: employee.department,
    division: normalizeOptionalText(employee.division),
    role: employee.role,
    jobLevel: employee.jobLevel ?? "individual",
    managerEmployeeId: normalizeOptionalText(employee.managerEmployeeId),
    workLocation: normalizeOptionalText(employee.workLocation),
    employmentType: employee.employmentType ?? null,
    standardHoursPerWeek: employee.standardHoursPerWeek ?? null,
    startDate: employee.startDate,
    endDate: employee.endDate ?? null,
    dateOfBirth: normalizeOptionalText(employee.dateOfBirth),
    governmentId: normalizeGovernmentId(employee.governmentId ?? EMPTY_GOVERNMENT_ID),
    address: normalizeAddress(employee.address ?? EMPTY_ADDRESS),
  };
}

export function mergeEmployeeUpdates(previous: Employee, updates: EmployeeUpdates): Employee {
  return normalizeEmployeeRecord({
    ...previous,
    ...updates,
    governmentId: updates.governmentId
      ? {
          ...previous.governmentId,
          ...updates.governmentId,
        }
      : previous.governmentId,
    address: updates.address
      ? {
          ...previous.address,
          ...updates.address,
        }
      : previous.address,
  });
}

export function getEmployeeDisplayName(employee: Pick<Employee, "preferredName" | "legalFirstName" | "legalLastName">) {
  const preferredName = employee.preferredName?.trim();
  const firstName = employee.legalFirstName.trim();
  const lastName = employee.legalLastName.trim();

  if (preferredName) {
    return [preferredName, lastName].filter(Boolean).join(" ");
  }

  return [firstName, lastName].filter(Boolean).join(" ");
}

export function getEmployeeAvatarInitials(employee: Pick<Employee, "preferredName" | "legalFirstName" | "legalLastName">) {
  const basis = employee.preferredName?.trim() || employee.legalFirstName.trim();
  const first = basis.charAt(0).toUpperCase();
  const last = employee.legalLastName.trim().charAt(0).toUpperCase();
  return `${first}${last || ""}` || "EM";
}

export function getEmployeeManagerName(
  employee: Pick<Employee, "managerEmployeeId">,
  employees: Record<string, Employee>
) {
  if (!employee.managerEmployeeId) {
    return null;
  }

  const manager = employees[employee.managerEmployeeId];
  return manager ? getEmployeeDisplayName(manager) : null;
}

export function formatJobLevel(jobLevel: JobLevel) {
  return jobLevel
    .split("-")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

export function formatEmploymentType(employmentType: EmploymentType | null | undefined) {
  if (!employmentType) {
    return "Not set";
  }

  return employmentType
    .split("-")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

export function formatGovernmentIdType(governmentIdType: GovernmentIdType | null | undefined) {
  if (!governmentIdType) {
    return "Not set";
  }

  return governmentIdType
    .split("-")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

export function maskGovernmentIdValue(value: string | null | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return "Not provided";
  }

  const visible = trimmed.slice(-4);
  return `${"•".repeat(Math.max(trimmed.length - 4, 4))}${visible}`;
}

export function buildEmployeeDirectorySearchText(employee: Employee) {
  return [
    getEmployeeDisplayName(employee),
    employee.employeeNumber,
    employee.workEmail,
    employee.personalEmail ?? "",
    employee.department,
    employee.division ?? "",
    employee.role,
    formatJobLevel(employee.jobLevel),
    employee.workLocation ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

export function summarizeEmployeeUpdates(previous: Employee, updates: EmployeeUpdates) {
  const merged = mergeEmployeeUpdates(previous, updates);
  const summaryBits: string[] = [];

  if (updates.governmentId) {
    summaryBits.push("Updated official ID details");
  }

  if (updates.address) {
    summaryBits.push("Updated address");
  }

  const safeKeys: Array<keyof Employee> = [
    "employeeNumber",
    "legalFirstName",
    "legalLastName",
    "preferredName",
    "workEmail",
    "personalEmail",
    "phone",
    "status",
    "department",
    "division",
    "role",
    "jobLevel",
    "managerEmployeeId",
    "workLocation",
    "employmentType",
    "standardHoursPerWeek",
    "startDate",
    "endDate",
    "dateOfBirth",
  ];

  for (const key of safeKeys) {
    if (!(key in updates)) {
      continue;
    }

    const nextValue = merged[key];
    summaryBits.push(`${String(key)}=${JSON.stringify(nextValue)}`);
  }

  return summaryBits.join(", ");
}
