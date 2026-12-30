function optionalNumber(value, key) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`"${key}" must be a finite number.`);
  }
  return value;
}

function optionalString(value, key) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new Error(`"${key}" must be a string.`);
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/**
 * Subscription-style unit economics: LTV, LTV/CAC and CAC payback.
 * Assumes constant ARPU, gross margin and churn. Pure function.
 */
export function computeUnitEconomics(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Unit-economics input must be an object.');
  }

  const currency = optionalString(input.currency, 'currency');
  const cac = optionalNumber(input.cac, 'cac');
  const arpuMonthly = optionalNumber(input.arpuMonthly, 'arpuMonthly');
  const grossMargin = optionalNumber(input.grossMargin, 'grossMargin');
  const monthlyChurnRate = optionalNumber(input.monthlyChurnRate, 'monthlyChurnRate');

  if (cac === undefined) throw new Error('"cac" is required.');
  if (!(cac > 0)) throw new Error('"cac" must be greater than 0.');
  if (arpuMonthly === undefined) throw new Error('"arpuMonthly" is required.');
  if (!(arpuMonthly > 0)) throw new Error('"arpuMonthly" must be greater than 0.');
  if (grossMargin === undefined) throw new Error('"grossMargin" is required.');
  if (grossMargin < 0 || grossMargin > 1) throw new Error('"grossMargin" must be between 0 and 1.');
  if (monthlyChurnRate === undefined) throw new Error('"monthlyChurnRate" is required.');
  if (monthlyChurnRate <= 0 || monthlyChurnRate >= 1) {
    throw new Error('"monthlyChurnRate" must be greater than 0 and less than 1.');
  }

  const monthlyGrossProfitPerCustomer = arpuMonthly * grossMargin;
  const averageCustomerLifetimeMonths = 1 / monthlyChurnRate;
  const ltv = monthlyGrossProfitPerCustomer / monthlyChurnRate;
  const ltvToCac = ltv / cac;
  const cacPaybackMonths = monthlyGrossProfitPerCustomer > 0 ? cac / monthlyGrossProfitPerCustomer : null;

  const warnings = [];
  if (ltvToCac < 3) {
    warnings.push('LTV/CAC 低于 3（常见经验参考值）；请结合行业、毛利率与增长阶段判断。');
  }
  if (cacPaybackMonths !== null && cacPaybackMonths > 12) {
    warnings.push('CAC 回收期超过 12 个月，请关注现金流压力。');
  }

  const result = {
    cac,
    arpuMonthly,
    grossMargin,
    monthlyChurnRate,
    monthlyGrossProfitPerCustomer,
    averageCustomerLifetimeMonths,
    ltv,
    ltvToCac,
    cacPaybackMonths,
    warnings,
    notes: [
      'LTV = 月度毛利 / 月流失率；CAC 回收期 = CAC / 月度毛利。',
      '该简化模型假设 ARPU、毛利率和流失率保持不变；实际业务应分群并考虑扩张收入（NRR）。',
      'LTV/CAC ≥ 3 和回收期 ≤ 12 个月只是常见经验阈值，不同行业与阶段差异很大。',
    ],
  };
  if (currency !== undefined) result.currency = currency;
  return result;
}
