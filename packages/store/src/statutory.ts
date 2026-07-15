import { calculateStatutoryContributions, type StatutoryRuleInput } from "@demo-payroll/core";
import type {
  Employee,
  EmployeeStatutoryAssignment,
  EmploymentType,
  PayrollEntry,
  StatutoryAssignmentStatus,
  StatutoryProfileTemplate,
  StatutoryRequiredEmployeeField,
  StatutoryRule,
} from "./types";

export const STATUTORY_REQUIRED_FIELD_OPTIONS: Array<{
  value: StatutoryRequiredEmployeeField;
  label: string;
}> = [
  { value: "dateOfBirth", label: "Date of Birth" },
  { value: "governmentId", label: "Official ID" },
  { value: "address.countryOrRegion", label: "Address Country / Region" },
  { value: "workLocation", label: "Work Location" },
  { value: "employmentType", label: "Employment Type" },
];

export const STATUTORY_RULE_CATEGORY_OPTIONS = [
  "income-tax",
  "social-security",
  "pension",
  "health",
  "other",
] as const;

export const STATUTORY_CALCULATION_TYPE_OPTIONS = [
  "fixed",
  "percentage",
  "bracketed",
] as const;

export const STATUTORY_BASIS_OPTIONS = ["gross-pay", "taxable-gross"] as const;

function normalizeOptionalText(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function normalizeRequiredFields(fields: StatutoryRequiredEmployeeField[] | undefined) {
  return [...new Set((fields ?? []).filter(Boolean))];
}

export function normalizeStatutoryRule(rule: StatutoryRule): StatutoryRule {
  return {
    ...rule,
    label: rule.label.trim(),
    thresholdAmount: rule.thresholdAmount ?? null,
    capAmount: rule.capAmount ?? null,
    roundingPrecision: rule.roundingPrecision ?? 2,
    withholdingOrder: rule.withholdingOrder ?? 0,
    appliesToEmploymentTypes: rule.appliesToEmploymentTypes?.length
      ? [...new Set(rule.appliesToEmploymentTypes)]
      : null,
    minimumAge: rule.minimumAge ?? null,
    maximumAge: rule.maximumAge ?? null,
    brackets:
      rule.calculationType === "bracketed"
        ? (rule.brackets ?? []).map((bracket) => ({
            upTo: bracket.upTo ?? null,
            employeeRate: bracket.employeeRate,
            employerRate: bracket.employerRate,
          }))
        : null,
  };
}

export function normalizeStatutoryProfileTemplate(
  template: StatutoryProfileTemplate
): StatutoryProfileTemplate {
  return {
    ...template,
    name: template.name.trim(),
    jurisdictionLabel: template.jurisdictionLabel.trim(),
    code: template.code.trim().toUpperCase(),
    effectiveTo: normalizeOptionalText(template.effectiveTo),
    notes: normalizeOptionalText(template.notes),
    requiredEmployeeFields: normalizeRequiredFields(template.requiredEmployeeFields),
    rules: template.rules.map(normalizeStatutoryRule),
  };
}

export function normalizeEmployeeStatutoryAssignment(
  assignment: EmployeeStatutoryAssignment
): EmployeeStatutoryAssignment {
  return {
    ...assignment,
    effectiveTo: normalizeOptionalText(assignment.effectiveTo),
  };
}

function toDayValue(value: string) {
  return new Date(`${value}T12:00:00.000Z`).getTime();
}

function intervalOverlaps(
  intervalStart: string,
  intervalEnd: string | null | undefined,
  targetStart: string,
  targetEnd: string
) {
  const start = toDayValue(intervalStart);
  const end = intervalEnd ? toDayValue(intervalEnd) : Number.POSITIVE_INFINITY;
  const targetStartValue = toDayValue(targetStart);
  const targetEndValue = toDayValue(targetEnd);

  return start <= targetEndValue && end >= targetStartValue;
}

export function resolveActiveStatutoryAssignment(
  assignments: Record<string, EmployeeStatutoryAssignment>,
  employeeId: string,
  periodStart: string,
  periodEnd: string
) {
  return Object.values(assignments)
    .filter((assignment) => assignment.employeeId === employeeId)
    .filter((assignment) => intervalOverlaps(assignment.effectiveFrom, assignment.effectiveTo, periodStart, periodEnd))
    .sort((left, right) => {
      const statusWeight: Record<StatutoryAssignmentStatus, number> = {
        active: 0,
        scheduled: 1,
        expired: 2,
      };
      if (statusWeight[left.status] !== statusWeight[right.status]) {
        return statusWeight[left.status] - statusWeight[right.status];
      }

      return right.effectiveFrom.localeCompare(left.effectiveFrom);
    })[0];
}

export function getEmployeeStatutoryMissingFields(
  employee: Employee,
  requiredFields: StatutoryRequiredEmployeeField[]
) {
  return requiredFields.filter((field) => {
    switch (field) {
      case "dateOfBirth":
        return !employee.dateOfBirth;
      case "governmentId":
        return !employee.governmentId.type || !employee.governmentId.value;
      case "address.countryOrRegion":
        return !employee.address.countryOrRegion;
      case "workLocation":
        return !employee.workLocation;
      case "employmentType":
        return !employee.employmentType;
      default:
        return true;
    }
  });
}

export function formatStatutoryRequiredField(field: StatutoryRequiredEmployeeField) {
  return (
    STATUTORY_REQUIRED_FIELD_OPTIONS.find((option) => option.value === field)?.label ?? field
  );
}

export function formatStatutoryCategory(category: StatutoryRule["category"]) {
  return category
    .split("-")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

export function formatStatutoryCalculationType(value: StatutoryRule["calculationType"]) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatStatutoryBasis(value: StatutoryRule["basis"]) {
  return value === "gross-pay" ? "Gross Pay" : "Taxable Gross";
}

export function getEmployeeAgeOnDate(dateOfBirth: string | null | undefined, referenceDate: string) {
  if (!dateOfBirth) {
    return null;
  }

  const dob = new Date(`${dateOfBirth}T12:00:00.000Z`);
  const reference = new Date(`${referenceDate}T12:00:00.000Z`);
  let age = reference.getUTCFullYear() - dob.getUTCFullYear();
  const hasBirthdayPassed =
    reference.getUTCMonth() > dob.getUTCMonth() ||
    (reference.getUTCMonth() === dob.getUTCMonth() && reference.getUTCDate() >= dob.getUTCDate());

  if (!hasBirthdayPassed) {
    age -= 1;
  }

  return age;
}

export function buildStatutoryRuleInputs(
  template: StatutoryProfileTemplate
): StatutoryRuleInput[] {
  return template.rules.map((rule) => ({
    ...rule,
    sourceTemplateId: template.id,
  }));
}

export function calculateEmployeeStatutorySnapshot(params: {
  employee: Employee;
  template: StatutoryProfileTemplate;
  grossPay: number;
  taxableGross?: number;
  runDate: string;
  defaultPrecision?: number;
}) {
  const age = getEmployeeAgeOnDate(params.employee.dateOfBirth, params.runDate);

  return calculateStatutoryContributions({
    grossPay: params.grossPay,
    taxableGross: params.taxableGross,
    employeeAge: age,
    employmentType: params.employee.employmentType,
    rules: buildStatutoryRuleInputs(params.template),
    defaultRoundingPrecision: params.defaultPrecision ?? 2,
  });
}

export function getEmployeeStatutoryAssignmentContext(
  employee: Employee,
  templates: Record<string, StatutoryProfileTemplate>,
  assignments: Record<string, EmployeeStatutoryAssignment>,
  periodStart: string,
  periodEnd: string
) {
  const assignment = resolveActiveStatutoryAssignment(assignments, employee.id, periodStart, periodEnd);
  const template = assignment ? templates[assignment.statutoryProfileTemplateId] ?? null : null;
  const missingRequiredFields = template
    ? getEmployeeStatutoryMissingFields(employee, template.requiredEmployeeFields)
    : [];

  return {
    assignment,
    template,
    missingRequiredFields,
    readiness: !assignment
      ? ("missing-assignment" as const)
      : missingRequiredFields.length > 0
        ? ("incomplete" as const)
        : ("ready" as const),
  };
}

export function getLatestStatutoryTotalsForEmployee(
  employeeId: string,
  payrollEntries: Record<string, PayrollEntry>
) {
  const latestEntry = Object.values(payrollEntries)
    .filter((entry) => entry.employeeId === employeeId)
    .sort((left, right) => right.payrollRunId.localeCompare(left.payrollRunId))[0];

  if (!latestEntry) {
    return null;
  }

  return {
    employeeDeductions: latestEntry.totalEmployeeStatutoryDeductions,
    employerContributions: latestEntry.totalEmployerStatutoryContributions,
  };
}

export function countAssignmentsForTemplate(
  templateId: string,
  assignments: Record<string, EmployeeStatutoryAssignment>
) {
  return Object.values(assignments).filter(
    (assignment) =>
      assignment.statutoryProfileTemplateId === templateId &&
      (assignment.status === "active" || assignment.status === "scheduled")
  ).length;
}

export function hasTemplateHistoricalUsage(
  templateId: string,
  payrollEntries: Record<string, PayrollEntry>
) {
  return Object.values(payrollEntries).some((entry) =>
    entry.deductionBreakdown.some(
      (lineItem) =>
        lineItem.sourceType === "statutory-profile" &&
        lineItem.sourceStatutoryTemplateId === templateId
    )
  );
}

export function buildStatutorySearchText(
  template: StatutoryProfileTemplate,
  assignmentCount: number
) {
  return [
    template.name,
    template.jurisdictionLabel,
    template.code,
    template.status,
    assignmentCount,
    template.requiredEmployeeFields.map(formatStatutoryRequiredField).join(" "),
    template.rules.map((rule) => rule.label).join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

export function formatEmploymentTypeOption(value: EmploymentType) {
  return value
    .split("-")
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}
