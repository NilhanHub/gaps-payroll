export type ConfiguredCalculationType = "fixed" | "percentage" | "bracketed";

export interface FixedOrPercentageRule {
  type: "fixed" | "percentage";
  value: number;
}

export interface RateBracket {
  upTo: number | null;
  rate: number;
}

export function roundAmount(value: number, precision = 2) {
  return Number(value.toFixed(precision));
}

export function applyThresholdAndCap(
  basisAmount: number,
  thresholdAmount?: number | null,
  capAmount?: number | null
) {
  const threshold = thresholdAmount ?? 0;
  const cappedBasis = capAmount !== null && capAmount !== undefined
    ? Math.min(Math.max(0, basisAmount), capAmount)
    : Math.max(0, basisAmount);

  return Math.max(0, cappedBasis - threshold);
}

export function calculateConfiguredDeductionAmount(
  basisAmount: number,
  rule: FixedOrPercentageRule,
  precision = 2
) {
  const amount = rule.type === "percentage" ? (basisAmount * rule.value) / 100 : rule.value;
  return roundAmount(amount, precision);
}

export function calculateBracketedAmount(
  basisAmount: number,
  brackets: RateBracket[],
  precision = 2
) {
  const normalizedBrackets = [...brackets].sort((left, right) => {
    if (left.upTo === null) {
      return 1;
    }

    if (right.upTo === null) {
      return -1;
    }

    return left.upTo - right.upTo;
  });

  let remaining = Math.max(0, basisAmount);
  let previousLimit = 0;
  let total = 0;

  for (const bracket of normalizedBrackets) {
    if (remaining <= 0) {
      break;
    }

    const currentLimit = bracket.upTo ?? Number.POSITIVE_INFINITY;
    const taxableWidth = Math.max(0, currentLimit - previousLimit);
    const taxableAmount = Math.min(remaining, taxableWidth);

    if (taxableAmount > 0) {
      total += (taxableAmount * bracket.rate) / 100;
      remaining -= taxableAmount;
    }

    previousLimit = currentLimit;
  }

  return roundAmount(total, precision);
}
