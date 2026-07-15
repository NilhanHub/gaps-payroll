/**
 * Pure logic for detecting payroll anomalies and policy violations.
 */

export interface AlertInput {
  employees: Record<string, { id: string; name: string; status: 'active' | 'inactive' }>;
  compProfiles: Record<string, { employeeId: string; baseSalary: number }>;
  payrollEntries: Record<string, { id: string; employeeId: string; netPay: number }>;
  statutoryProfiles?: Record<
    string,
    {
      assignedProfileName?: string | null;
      missingRequiredFields?: string[];
    }
  >;
  baselines?: Record<string, number>; // EmployeeId -> Baseline NetPay
  policy?: Partial<AlertPolicy>;
}

export interface DetectedAlert {
  type:
    | 'negative-net'
    | 'unusual-variance'
    | 'missing-comp'
    | 'missing-statutory-profile'
    | 'incomplete-statutory-profile';
  severity: 'critical' | 'warning';
  entityId: string;
  entityType: 'employee' | 'payroll-entry';
  message: string;
}

export interface AlertPolicy {
  enableMissingCompAlerts: boolean;
  enableUnusualVarianceAlerts: boolean;
  enableMissingStatutoryAlerts: boolean;
  enableIncompleteStatutoryAlerts: boolean;
  varianceThreshold: number;
  missingCompSeverity: 'warning' | 'critical';
  unusualVarianceSeverity: 'warning' | 'critical';
  statutoryAlertSeverity: 'warning' | 'critical';
}

export const DEFAULT_ALERT_POLICY: AlertPolicy = {
  enableMissingCompAlerts: true,
  enableUnusualVarianceAlerts: true,
  enableMissingStatutoryAlerts: true,
  enableIncompleteStatutoryAlerts: true,
  varianceThreshold: 0.2,
  missingCompSeverity: 'critical',
  unusualVarianceSeverity: 'warning',
  statutoryAlertSeverity: 'warning',
};

/**
 * Scans payroll data and returns a list of detected alerts.
 */
export function detectAlerts(input: AlertInput): DetectedAlert[] {
  const alerts: DetectedAlert[] = [];
  const { employees, compProfiles, payrollEntries, statutoryProfiles = {}, baselines = {} } = input;
  const policy = {
    ...DEFAULT_ALERT_POLICY,
    ...input.policy,
  };

  // 1. Missing Comp Profiles (Active Employees only)
  if (policy.enableMissingCompAlerts) {
    for (const empId in employees) {
      const emp = employees[empId];
      if (emp.status === 'active' && !compProfiles[empId]) {
        alerts.push({
          type: 'missing-comp',
          severity: policy.missingCompSeverity,
          entityId: empId,
          entityType: 'employee',
          message: `Active employee ${emp.name} is missing a compensation profile.`,
        });
      }
    }
  }

  if (policy.enableMissingStatutoryAlerts || policy.enableIncompleteStatutoryAlerts) {
    for (const empId in employees) {
      const employee = employees[empId];
      if (employee.status !== "active") {
        continue;
      }

      const statutoryProfile = statutoryProfiles[empId];

      if (!statutoryProfile?.assignedProfileName) {
        if (policy.enableMissingStatutoryAlerts) {
          alerts.push({
            type: "missing-statutory-profile",
            severity: policy.statutoryAlertSeverity,
            entityId: empId,
            entityType: "employee",
            message: `Active employee ${employee.name} is missing a statutory profile assignment.`,
          });
        }
        continue;
      }

      if (
        policy.enableIncompleteStatutoryAlerts &&
        statutoryProfile.missingRequiredFields &&
        statutoryProfile.missingRequiredFields.length > 0
      ) {
        alerts.push({
          type: "incomplete-statutory-profile",
          severity: policy.statutoryAlertSeverity,
          entityId: empId,
          entityType: "employee",
          message: `${employee.name} is missing ${statutoryProfile.missingRequiredFields.join(", ")} for statutory profile ${statutoryProfile.assignedProfileName}.`,
        });
      }
    }
  }

  // 2. Negative Net Pay and Unusual Variance
  for (const entryId in payrollEntries) {
    const entry = payrollEntries[entryId];
    
    // Negative Net
    if (entry.netPay < 0) {
      alerts.push({
        type: 'negative-net',
        severity: 'critical',
        entityId: entryId,
        entityType: 'payroll-entry',
        message: `Payroll entry ${entryId} has negative net pay (${entry.netPay}).`,
      });
    }

    // Unusual Variance (> 20%)
    const baseline = baselines[entry.employeeId];
    if (baseline !== undefined && policy.enableUnusualVarianceAlerts) {
      const variance = Math.abs(entry.netPay - baseline) / baseline;
      if (variance > policy.varianceThreshold) {
        alerts.push({
          type: 'unusual-variance',
          severity: policy.unusualVarianceSeverity,
          entityId: entryId,
          entityType: 'payroll-entry',
          message: `Unusual variance detected: Net pay (${entry.netPay}) differs from baseline (${baseline}) by ${(variance * 100).toFixed(1)}%.`,
        });
      }
    }
  }

  return alerts;
}
