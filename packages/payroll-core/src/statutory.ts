import {
  applyThresholdAndCap,
  calculateBracketedAmount,
  calculateConfiguredDeductionAmount,
  roundAmount,
  type RateBracket,
} from "./rules";

export type StatutoryRuleCategory =
  | "income-tax"
  | "social-security"
  | "pension"
  | "health"
  | "other";
export type StatutoryCalculationType = "fixed" | "percentage" | "bracketed";
export type StatutoryBasis = "gross-pay" | "taxable-gross";

export interface StatutoryBracket extends Omit<RateBracket, "rate"> {
  employeeRate: number;
  employerRate: number;
}

export interface StatutoryRuleInput {
  id: string;
  label: string;
  category: StatutoryRuleCategory;
  calculationType: StatutoryCalculationType;
  basis: StatutoryBasis;
  employeeShare: number;
  employerShare: number;
  thresholdAmount?: number | null;
  capAmount?: number | null;
  roundingPrecision?: number | null;
  withholdingOrder?: number | null;
  appliesToEmploymentTypes?: readonly string[] | null;
  minimumAge?: number | null;
  maximumAge?: number | null;
  brackets?: StatutoryBracket[] | null;
  sourceTemplateId?: string;
}

export interface StatutoryLineItem {
  id: string;
  ruleId: string;
  templateId?: string;
  label: string;
  category: StatutoryRuleCategory;
  classification: "statutory";
  sourceType: "statutory-profile";
  payer: "employee" | "employer";
  amount: number;
}

export interface StatutoryCalculationInput {
  grossPay: number;
  taxableGross?: number;
  employeeAge?: number | null;
  employmentType?: string | null;
  rules: StatutoryRuleInput[];
  defaultRoundingPrecision?: number;
}

export interface StatutoryCalculationResult {
  employeeDeductionsTotal: number;
  employerContributionsTotal: number;
  lineItems: StatutoryLineItem[];
}

function ruleApplies(
  rule: StatutoryRuleInput,
  employmentType?: string | null,
  employeeAge?: number | null
) {
  if (rule.appliesToEmploymentTypes?.length) {
    if (!employmentType || !rule.appliesToEmploymentTypes.includes(employmentType)) {
      return false;
    }
  }

  if (rule.minimumAge !== null && rule.minimumAge !== undefined) {
    if (employeeAge === null || employeeAge === undefined || employeeAge < rule.minimumAge) {
      return false;
    }
  }

  if (rule.maximumAge !== null && rule.maximumAge !== undefined) {
    if (employeeAge === null || employeeAge === undefined || employeeAge > rule.maximumAge) {
      return false;
    }
  }

  return true;
}

function calculateRuleShareAmount(
  rule: StatutoryRuleInput,
  payer: "employee" | "employer",
  basisAmount: number,
  precision: number
) {
  const shareValue = payer === "employee" ? rule.employeeShare : rule.employerShare;
  const adjustedBasis = applyThresholdAndCap(basisAmount, rule.thresholdAmount, rule.capAmount);

  if (rule.calculationType === "bracketed") {
    const brackets = (rule.brackets ?? []).map((bracket) => ({
      upTo: bracket.upTo,
      rate: payer === "employee" ? bracket.employeeRate : bracket.employerRate,
    }));
    return calculateBracketedAmount(adjustedBasis, brackets, precision);
  }

  return calculateConfiguredDeductionAmount(
    adjustedBasis,
    {
      type: rule.calculationType,
      value: shareValue,
    },
    precision
  );
}

export function calculateStatutoryContributions(
  input: StatutoryCalculationInput
): StatutoryCalculationResult {
  const taxableGross = input.taxableGross ?? input.grossPay;
  const lineItems: StatutoryLineItem[] = [];

  const orderedRules = [...input.rules].sort(
    (left, right) => (left.withholdingOrder ?? 0) - (right.withholdingOrder ?? 0)
  );

  for (const rule of orderedRules) {
    if (!ruleApplies(rule, input.employmentType, input.employeeAge)) {
      continue;
    }

    const precision = rule.roundingPrecision ?? input.defaultRoundingPrecision ?? 2;
    const basisAmount = rule.basis === "taxable-gross" ? taxableGross : input.grossPay;

    const employeeAmount = calculateRuleShareAmount(rule, "employee", basisAmount, precision);
    if (employeeAmount > 0) {
      lineItems.push({
        id: `${rule.id}-employee`,
        ruleId: rule.id,
        templateId: rule.sourceTemplateId,
        label: rule.label,
        category: rule.category,
        classification: "statutory",
        sourceType: "statutory-profile",
        payer: "employee",
        amount: employeeAmount,
      });
    }

    const employerAmount = calculateRuleShareAmount(rule, "employer", basisAmount, precision);
    if (employerAmount > 0) {
      lineItems.push({
        id: `${rule.id}-employer`,
        ruleId: rule.id,
        templateId: rule.sourceTemplateId,
        label: rule.label,
        category: rule.category,
        classification: "statutory",
        sourceType: "statutory-profile",
        payer: "employer",
        amount: employerAmount,
      });
    }
  }

  return {
    employeeDeductionsTotal: roundAmount(
      lineItems
        .filter((lineItem) => lineItem.payer === "employee")
        .reduce((sum, lineItem) => sum + lineItem.amount, 0),
      input.defaultRoundingPrecision ?? 2
    ),
    employerContributionsTotal: roundAmount(
      lineItems
        .filter((lineItem) => lineItem.payer === "employer")
        .reduce((sum, lineItem) => sum + lineItem.amount, 0),
      input.defaultRoundingPrecision ?? 2
    ),
    lineItems,
  };
}
