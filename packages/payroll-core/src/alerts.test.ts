import { describe, it, expect } from 'vitest';
import { detectAlerts } from './alerts';

describe('Alert Rule Parsers', () => {
  const mockEmployees = {
    'emp-1': { id: 'emp-1', name: 'John Doe', status: 'active' as const },
    'emp-2': { id: 'emp-2', name: 'Jane Smith', status: 'active' as const },
    'emp-3': { id: 'emp-3', name: 'Bob Brown', status: 'inactive' as const },
  };

  const mockCompProfiles = {
    'emp-1': { employeeId: 'emp-1', baseSalary: 5000 },
    // emp-2 missing comp profile
    'emp-3': { employeeId: 'emp-3', baseSalary: 4000 },
  };

  const mockPayrollEntries = {
    'ent-1': { id: 'ent-1', employeeId: 'emp-1', netPay: 4000 },
    'ent-2': { id: 'ent-2', employeeId: 'emp-2', netPay: -100 }, // Negative net
  };

  it('should detect missing compensation profiles for active employees', () => {
    const alerts = detectAlerts({
      employees: mockEmployees,
      compProfiles: mockCompProfiles,
      payrollEntries: {},
    });

    const missingComp = alerts.filter(a => a.type === 'missing-comp');
    expect(missingComp).toHaveLength(1);
    expect(missingComp[0].entityId).toBe('emp-2');
    expect(missingComp[0].severity).toBe('critical');
  });

  it('should not detect missing compensation profiles for inactive employees', () => {
    const alerts = detectAlerts({
      employees: {
        'emp-4': { id: 'emp-4', name: 'Gone Guy', status: 'inactive' as const }
      },
      compProfiles: {},
      payrollEntries: {},
    });

    const missingComp = alerts.filter(a => a.type === 'missing-comp');
    expect(missingComp).toHaveLength(0);
  });

  it('should detect negative net pay in payroll entries', () => {
    const alerts = detectAlerts({
      employees: mockEmployees,
      compProfiles: mockCompProfiles,
      payrollEntries: mockPayrollEntries,
    });

    const negativeNet = alerts.filter(a => a.type === 'negative-net');
    expect(negativeNet).toHaveLength(1);
    expect(negativeNet[0].entityId).toBe('ent-2');
    expect(negativeNet[0].severity).toBe('critical');
  });

  it('should detect unusual variance (>20%) compared to baseline', () => {
    // Current entry: 6000, Baseline: 4000 (50% increase)
    const alerts = detectAlerts({
      employees: mockEmployees,
      compProfiles: mockCompProfiles,
      payrollEntries: {
        'ent-1': { id: 'ent-1', employeeId: 'emp-1', netPay: 6000 }
      },
      baselines: {
        'emp-1': 4000
      }
    });

    const variance = alerts.filter(a => a.type === 'unusual-variance');
    expect(variance).toHaveLength(1);
    expect(variance[0].entityId).toBe('ent-1');
    expect(variance[0].severity).toBe('warning');
  });

  it('should not detect variance if within 20% limit', () => {
    // Current entry: 4500, Baseline: 4000 (12.5% increase)
    const alerts = detectAlerts({
      employees: mockEmployees,
      compProfiles: mockCompProfiles,
      payrollEntries: {
        'ent-1': { id: 'ent-1', employeeId: 'emp-1', netPay: 4500 }
      },
      baselines: {
        'emp-1': 4000
      }
    });

    const variance = alerts.filter(a => a.type === 'unusual-variance');
    expect(variance).toHaveLength(0);
  });

  it("should detect missing statutory profile assignments for active employees", () => {
    const alerts = detectAlerts({
      employees: mockEmployees,
      compProfiles: mockCompProfiles,
      payrollEntries: {},
      statutoryProfiles: {
        "emp-1": { assignedProfileName: "Global Standard", missingRequiredFields: [] },
      },
    });

    const missingStatutory = alerts.filter((alert) => alert.type === "missing-statutory-profile");
    expect(missingStatutory).toHaveLength(1);
    expect(missingStatutory[0].entityId).toBe("emp-2");
  });

  it("should detect incomplete statutory profiles when required employee data is missing", () => {
    const alerts = detectAlerts({
      employees: mockEmployees,
      compProfiles: mockCompProfiles,
      payrollEntries: {},
      statutoryProfiles: {
        "emp-1": { assignedProfileName: "Global Standard", missingRequiredFields: [] },
        "emp-2": {
          assignedProfileName: "Executive Bracketed",
          missingRequiredFields: ["Official ID", "Date of Birth"],
        },
      },
    });

    const incompleteStatutory = alerts.filter(
      (alert) => alert.type === "incomplete-statutory-profile"
    );
    expect(incompleteStatutory).toHaveLength(1);
    expect(incompleteStatutory[0].message).toContain("Official ID");
  });
});
