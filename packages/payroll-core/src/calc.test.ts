import { describe, it, expect } from 'vitest';
import { calculateGrossToNet } from './logic';
import type { TaxTier, DeductionRule, AdjustmentItem } from './logic';

describe('Tiered Tax & Advanced Payroll Calculations', () => {
  const standardTiers: TaxTier[] = [
    { min: 0, max: 10000, rate: 0 },
    { min: 10000, max: 30000, rate: 10 },
    { min: 30000, max: null, rate: 20 },
  ];

  it('should apply 0% tax for income entirely within the first tier', () => {
    const result = calculateGrossToNet({
      grossPay: 8000,
      taxTiers: standardTiers,
      deductionRules: [],
      adjustments: []
    });
    expect(result.taxableGross).toBe(8000);
    expect(result.totalTaxes).toBe(0);
    expect(result.netPay).toBe(8000);
  });

  it('should apply tiered tax accurately across multiple brackets', () => {
    // 50,000 Gross
    // Tier 1 (0 - 10,000): 10,000 * 0% = 0
    // Tier 2 (10,000 - 30,000): 20,000 * 10% = 2,000
    // Tier 3 (30,000+): 20,000 * 20% = 4,000
    // Total Tax: 6,000
    // Net Pay: 44,000
    const result = calculateGrossToNet({
      grossPay: 50000,
      taxTiers: standardTiers,
      deductionRules: [],
      adjustments: []
    });
    expect(result.taxableGross).toBe(50000);
    expect(result.totalTaxes).toBe(6000);
    expect(result.netPay).toBe(44000);
  });

  it('should reduce taxable gross when pre-tax deductions are applied', () => {
    const deductions: DeductionRule[] = [
      { id: '1', name: '401k', type: 'percentage', value: 10, isPreTax: true }
    ];
    // Gross: 50,000
    // 401k (10%): 5,000
    // Taxable Gross: 45,000
    // Tier 1 (0 to 10k): 10k * 0 = 0
    // Tier 2 (10k to 30k): 20k * 0.1 = 2000
    // Tier 3 (30k to 45k): 15k * 0.2 = 3000
    // Total Tax = 5,000
    // Total Deductions = 5,000
    // Net = 50,000 - 5,000 (deductions) - 5,000 (tax) = 40,000
    const result = calculateGrossToNet({
      grossPay: 50000,
      taxTiers: standardTiers,
      deductionRules: deductions,
      adjustments: []
    });
    expect(result.totalPreTaxDeductions).toBe(5000);
    expect(result.taxableGross).toBe(45000);
    expect(result.totalTaxes).toBe(5000);
    expect(result.netPay).toBe(40000);
  });

  it('should handle post-tax deductions without reducing taxable gross', () => {
    const deductions: DeductionRule[] = [
      { id: '2', name: 'Union Dues', type: 'fixed', value: 500, isPreTax: false }
    ];
    // Gross: 50,000
    // Taxable Gross: 50,000
    // Tax: 6,000 (from previous test)
    // Post-tax Deduction: 500
    // Net: 50,000 - 6,000 - 500 = 43,500
    const result = calculateGrossToNet({
      grossPay: 50000,
      taxTiers: standardTiers,
      deductionRules: deductions,
      adjustments: []
    });
    expect(result.totalPreTaxDeductions).toBe(0);
    expect(result.totalPostTaxDeductions).toBe(500);
    expect(result.taxableGross).toBe(50000);
    expect(result.totalTaxes).toBe(6000);
    expect(result.netPay).toBe(43500);
  });

  it('should properly differentiate taxable vs non-taxable adjustments', () => {
    const adjustments: AdjustmentItem[] = [
      { name: 'Bonus', amount: 10000, type: 'bonus', isTaxable: true },
      { name: 'Expense Reimburs', amount: 2000, type: 'reimbursement', isTaxable: false }
    ];
    // Gross: 40,000
    // Taxable Adjustments: 10,000
    // Non-Taxable Adjustments: 2,000
    // Taxable Gross: 40,000 + 10,000 = 50,000
    // Tax on 50,000 = 6,000
    // Net = Base(40k) + Adj(12k) - Tax(6k) = 46,000
    const result = calculateGrossToNet({
      grossPay: 40000,
      taxTiers: standardTiers,
      deductionRules: [],
      adjustments: adjustments
    });
    expect(result.taxableGross).toBe(50000);
    expect(result.totalTaxes).toBe(6000);
    expect(result.totalAdjustments).toBe(12000);
    expect(result.netPay).toBe(46000);
  });

  it('should not allow negative net pay even with excessive deductions', () => {
    const deductions: DeductionRule[] = [
      { id: '1', name: 'Wage Garnishment', type: 'fixed', value: 100000, isPreTax: false }
    ];
    const result = calculateGrossToNet({
      grossPay: 50000,
      taxTiers: standardTiers,
      deductionRules: deductions,
      adjustments: []
    });
    expect(result.netPay).toBe(0);
  });
});
