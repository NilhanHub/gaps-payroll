import { describe, expect, it } from "vitest";
import { detectAlerts } from "./alerts";

describe("configurable alert policy", () => {
  const employees = {
    "emp-1": { id: "emp-1", name: "Alice", status: "active" as const },
    "emp-2": { id: "emp-2", name: "Bob", status: "active" as const }
  };

  const compProfiles = {
    "emp-1": { employeeId: "emp-1", baseSalary: 120000 }
  };

  it("supports disabling missing-comp alerts", () => {
    const alerts = detectAlerts({
      employees,
      compProfiles,
      payrollEntries: {},
      policy: {
        enableMissingCompAlerts: false
      }
    });

    expect(alerts.find((alert) => alert.type === "missing-comp")).toBeUndefined();
  });

  it("uses the configured variance threshold and severity", () => {
    const alerts = detectAlerts({
      employees,
      compProfiles,
      payrollEntries: {
        "ent-1": { id: "ent-1", employeeId: "emp-1", netPay: 5200 }
      },
      baselines: {
        "emp-1": 4000
      },
      statutoryProfiles: {
        "emp-1": { assignedProfileName: "Global Standard", missingRequiredFields: [] },
        "emp-2": { assignedProfileName: "Global Standard", missingRequiredFields: [] },
      },
      policy: {
        enableMissingCompAlerts: false,
        varianceThreshold: 0.25,
        unusualVarianceSeverity: "critical",
        enableMissingStatutoryAlerts: false,
        enableIncompleteStatutoryAlerts: false,
      }
    });

    expect(alerts).toHaveLength(1);
    expect(alerts[0].type).toBe("unusual-variance");
    expect(alerts[0].severity).toBe("critical");
  });

  it("supports disabling unusual-variance alerts", () => {
    const alerts = detectAlerts({
      employees,
      compProfiles,
      payrollEntries: {
        "ent-1": { id: "ent-1", employeeId: "emp-1", netPay: 7000 }
      },
      baselines: {
        "emp-1": 4000
      },
      policy: {
        enableUnusualVarianceAlerts: false
      }
    });

    expect(alerts.find((alert) => alert.type === "unusual-variance")).toBeUndefined();
  });

  it("supports disabling missing statutory alerts and configuring statutory severity", () => {
    const alerts = detectAlerts({
      employees,
      compProfiles,
      payrollEntries: {},
      statutoryProfiles: {
        "emp-1": { assignedProfileName: "Global Standard", missingRequiredFields: [] },
      },
      policy: {
        enableMissingStatutoryAlerts: false,
        enableIncompleteStatutoryAlerts: true,
        statutoryAlertSeverity: "critical",
      },
    });

    expect(alerts.find((alert) => alert.type === "missing-statutory-profile")).toBeUndefined();
  });
});
