import { describe, expect, it } from "vitest";
import { calculateStatutoryContributions } from "./statutory";

describe("statutory profile calculations", () => {
  it("calculates fixed employee and employer statutory amounts", () => {
    const result = calculateStatutoryContributions({
      grossPay: 5000,
      rules: [
        {
          id: "rule-fixed",
          label: "Fixed Social Contribution",
          category: "social-security",
          calculationType: "fixed",
          basis: "gross-pay",
          employeeShare: 150,
          employerShare: 225,
        },
      ],
    });

    expect(result.employeeDeductionsTotal).toBe(150);
    expect(result.employerContributionsTotal).toBe(225);
    expect(result.lineItems).toHaveLength(2);
  });

  it("calculates percentage rules from gross pay", () => {
    const result = calculateStatutoryContributions({
      grossPay: 4000,
      rules: [
        {
          id: "rule-percentage",
          label: "Core Pension",
          category: "pension",
          calculationType: "percentage",
          basis: "gross-pay",
          employeeShare: 5,
          employerShare: 7.5,
        },
      ],
    });

    expect(result.employeeDeductionsTotal).toBe(200);
    expect(result.employerContributionsTotal).toBe(300);
  });

  it("calculates bracketed employee and employer contributions across tiers", () => {
    const result = calculateStatutoryContributions({
      grossPay: 5000,
      rules: [
        {
          id: "rule-bracketed",
          label: "Graduated Income Levy",
          category: "income-tax",
          calculationType: "bracketed",
          basis: "gross-pay",
          employeeShare: 0,
          employerShare: 0,
          brackets: [
            { upTo: 1000, employeeRate: 5, employerRate: 0 },
            { upTo: 3000, employeeRate: 10, employerRate: 2 },
            { upTo: null, employeeRate: 15, employerRate: 3 },
          ],
        },
      ],
    });

    expect(result.employeeDeductionsTotal).toBe(550);
    expect(result.employerContributionsTotal).toBe(100);
  });

  it("applies thresholds and caps per payroll run", () => {
    const result = calculateStatutoryContributions({
      grossPay: 6000,
      rules: [
        {
          id: "rule-threshold-cap",
          label: "Thresholded Health Fund",
          category: "health",
          calculationType: "percentage",
          basis: "gross-pay",
          employeeShare: 10,
          employerShare: 10,
          thresholdAmount: 1000,
          capAmount: 4000,
        },
      ],
    });

    expect(result.employeeDeductionsTotal).toBe(300);
    expect(result.employerContributionsTotal).toBe(300);
  });

  it("filters rules by employment type", () => {
    const result = calculateStatutoryContributions({
      grossPay: 6000,
      employmentType: "contract",
      rules: [
        {
          id: "rule-eligible",
          label: "Contractor Levy",
          category: "other",
          calculationType: "fixed",
          basis: "gross-pay",
          employeeShare: 100,
          employerShare: 0,
          appliesToEmploymentTypes: ["contract"],
        },
        {
          id: "rule-ineligible",
          label: "Full Time Levy",
          category: "other",
          calculationType: "fixed",
          basis: "gross-pay",
          employeeShare: 200,
          employerShare: 0,
          appliesToEmploymentTypes: ["full-time"],
        },
      ],
    });

    expect(result.employeeDeductionsTotal).toBe(100);
    expect(result.lineItems).toHaveLength(1);
  });
});
