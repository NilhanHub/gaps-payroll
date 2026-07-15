/**
 * Pure functional payroll calculation logic.
 */

import { calculateConfiguredDeductionAmount } from "./rules";

export interface DeductionRule {
  id: string;
  name: string;
  type: 'fixed' | 'percentage';
  value: number;
}

export interface AdjustmentItem {
  name: string;
  amount: number;
  type: 'bonus' | 'reimbursement';
}

export interface CalculationResult {
  grossPay: number;
  netPay: number;
  totalDeductions: number;
  totalAdjustments: number;
  breakdown: {
    deductions: Record<string, number>;
    adjustments: Record<string, number>;
  };
}

/**
 * Calculates net pay from gross pay, deduction rules, and adjustments.
 */
export function calculatePayroll(
  grossPay: number,
  deductionRules: DeductionRule[] = [],
  adjustments: AdjustmentItem[] = []
): CalculationResult {
  const breakdown = {
    deductions: {} as Record<string, number>,
    adjustments: {} as Record<string, number>,
  };

  let totalDeductions = 0;
  for (const rule of deductionRules) {
    const amount = calculateConfiguredDeductionAmount(grossPay, rule);
    breakdown.deductions[rule.name] = amount;
    totalDeductions += amount;
  }

  let totalAdjustments = 0;
  for (const adj of adjustments) {
    breakdown.adjustments[adj.name] = adj.amount;
    totalAdjustments += adj.amount;
  }

  const netPay = grossPay - totalDeductions + totalAdjustments;

  return {
    grossPay,
    netPay: Math.max(0, netPay), // Prevent negative net pay
    totalDeductions,
    totalAdjustments,
    breakdown,
  };
}

export * from './logic';
export * from './alerts';
export * from "./rules";
export * from "./statutory";
