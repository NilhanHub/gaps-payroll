import { calculateConfiguredDeductionAmount } from "./rules";

export interface TaxTier {
  min: number;
  max: number | null;
  rate: number;
}

export interface DeductionRule {
  id: string;
  name: string;
  type: 'fixed' | 'percentage';
  value: number;
  isPreTax: boolean;
}

export interface AdjustmentItem {
  name: string;
  amount: number;
  type: 'bonus' | 'reimbursement';
  isTaxable: boolean;
}

export interface AdvancedCalculationResult {
  grossPay: number;
  taxableGross: number;
  totalPreTaxDeductions: number;
  totalPostTaxDeductions: number;
  totalTaxes: number;
  totalAdjustments: number;
  netPay: number;
}

export interface CalculationInput {
  grossPay: number;
  taxTiers: TaxTier[];
  deductionRules: DeductionRule[];
  adjustments: AdjustmentItem[];
}

export function calculateGrossToNet(input: CalculationInput): AdvancedCalculationResult {
  const { grossPay, taxTiers, deductionRules, adjustments } = input;

  // 1. Calculate Pre-Tax Deductions
  let totalPreTaxDeductions = 0;
  for (const rule of deductionRules) {
    if (rule.isPreTax) {
      totalPreTaxDeductions += calculateConfiguredDeductionAmount(grossPay, rule);
    }
  }

  // 2. Calculate Taxable Adjustments
  let totalTaxableAdjustments = 0;
  let totalAdjustments = 0;
  for (const adj of adjustments) {
    totalAdjustments += adj.amount;
    if (adj.isTaxable) {
      totalTaxableAdjustments += adj.amount;
    }
  }

  // 3. Taxable Gross
  const taxableGross = Math.max(0, grossPay - totalPreTaxDeductions + totalTaxableAdjustments);

  // 4. Calculate Tiered Taxes
  let totalTaxes = 0;
  for (const tier of taxTiers) {
    if (taxableGross > tier.min) {
      const taxableInThisTier = tier.max === null 
        ? taxableGross - tier.min 
        : Math.min(taxableGross, tier.max) - tier.min;
      
      if (taxableInThisTier > 0) {
        totalTaxes += (taxableInThisTier * tier.rate) / 100;
      }
    }
  }

  // 5. Calculate Post-Tax Deductions
  let totalPostTaxDeductions = 0;
  for (const rule of deductionRules) {
    if (!rule.isPreTax) {
      totalPostTaxDeductions += calculateConfiguredDeductionAmount(grossPay, rule);
    }
  }

  // 6. Net Pay
  // Net = Gross + All Adjustments - All Deductions - Taxes
  const netPayRaw = grossPay + totalAdjustments - totalPreTaxDeductions - totalPostTaxDeductions - totalTaxes;
  const netPay = Math.max(0, netPayRaw);

  return {
    grossPay,
    taxableGross,
    totalPreTaxDeductions,
    totalPostTaxDeductions,
    totalTaxes,
    totalAdjustments,
    netPay,
  };
}
