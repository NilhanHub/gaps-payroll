import { describe, expect, it } from "vitest";
import {
  getEmployeeAvatarInitials,
  getEmployeeDisplayName,
  normalizeEmployeeRecord,
  summarizeEmployeeUpdates,
} from "./employee-record";

describe("employee record helpers", () => {
  it("normalizes legacy employee identity fields into the enterprise shape", () => {
    const employee = normalizeEmployeeRecord({
      id: "1",
      name: "Alice Johnson",
      email: "alice@example.com",
      status: "active",
      department: "Engineering",
      role: "Senior Engineer",
      startDate: "2024-03-18",
      endDate: null,
    });

    expect(employee.employeeNumber).toBe("EMP-1");
    expect(employee.legalFirstName).toBe("Alice");
    expect(employee.legalLastName).toBe("Johnson");
    expect(employee.workEmail).toBe("alice@example.com");
    expect(employee.jobLevel).toBe("individual");
    expect(employee.governmentId).toEqual({ type: null, value: null });
    expect(employee.address).toEqual({
      line1: null,
      line2: null,
      city: null,
      stateOrRegion: null,
      postalCode: null,
      countryOrRegion: null,
    });
  });

  it("derives display identity and initials from preferred and legal names", () => {
    const employee = normalizeEmployeeRecord({
      id: "emp-1",
      legalFirstName: "Alice",
      legalLastName: "Johnson",
      preferredName: "Allie",
      workEmail: "alice@example.com",
      status: "active",
      department: "Engineering",
      role: "Senior Engineer",
      startDate: "2024-03-18",
      endDate: null,
    });

    expect(getEmployeeDisplayName(employee)).toBe("Allie Johnson");
    expect(getEmployeeAvatarInitials(employee)).toBe("AJ");
  });

  it("summarizes sensitive employee updates without exposing raw ID or address values", () => {
    const previous = normalizeEmployeeRecord({
      id: "emp-1",
      legalFirstName: "Alice",
      legalLastName: "Johnson",
      workEmail: "alice@example.com",
      status: "active",
      department: "Engineering",
      role: "Senior Engineer",
      startDate: "2024-03-18",
      endDate: null,
    });

    const summary = summarizeEmployeeUpdates(previous, {
      governmentId: {
        type: "passport",
        value: "P1234567",
      },
      address: {
        line1: "221B Baker Street",
        city: "London",
        countryOrRegion: "United Kingdom",
      },
      standardHoursPerWeek: 37.5,
    });

    expect(summary).toContain("Updated official ID details");
    expect(summary).toContain("Updated address");
    expect(summary).toContain("standardHoursPerWeek=37.5");
    expect(summary).not.toContain("P1234567");
    expect(summary).not.toContain("221B Baker Street");
  });
});
