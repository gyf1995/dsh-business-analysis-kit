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
 * Unit break-even and target-profit calculation. Pure function.
 */
export function computeBreakEven(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Break-even input must be an object.');
  }

  const currency = optionalString(input.currency, 'currency');
  const pricePerUnit = optionalNumber(input.pricePerUnit, 'pricePerUnit');
  const variableCostPerUnit = optionalNumber(input.variableCostPerUnit, 'variableCostPerUnit');
  const fixedCosts = optionalNumber(input.fixedCosts, 'fixedCosts');
  const targetProfit = optionalNumber(input.targetProfit, 'targetProfit') ?? 0;
  const expectedUnits = optionalNumber(input.expectedUnits, 'expectedUnits');

  if (pricePerUnit === undefined) throw new Error('"pricePerUnit" is required.');
  if (!(pricePerUnit > 0)) throw new Error('"pricePerUnit" must be greater than 0.');
  if (variableCostPerUnit === undefined) throw new Error('"variableCostPerUnit" is required.');
  if (variableCostPerUnit < 0) throw new Error('"variableCostPerUnit" must be greater than or equal to 0.');
  if (variableCostPerUnit >= pricePerUnit) {
    throw new Error('"pricePerUnit" must be greater than "variableCostPerUnit"; otherwise each unit has no positive contribution margin.');
  }
  if (fixedCosts === undefined) throw new Error('"fixedCosts" is required.');
  if (fixedCosts < 0) throw new Error('"fixedCosts" must be greater than or equal to 0.');
  if (targetProfit < 0) throw new Error('"targetProfit" must be greater than or equal to 0.');
  if (expectedUnits !== undefined && !(expectedUnits > 0)) {
    throw new Error('"expectedUnits" must be greater than 0 when provided.');
  }

  const contributionMarginPerUnit = pricePerUnit - variableCostPerUnit;
  const contributionMarginRatio = contributionMarginPerUnit / pricePerUnit;
  const breakEvenUnits = fixedCosts / contributionMarginPerUnit;
  const breakEvenRevenue = breakEvenUnits * pricePerUnit;
  const targetUnits = (fixedCosts + targetProfit) / contributionMarginPerUnit;
  const targetRevenue = targetUnits * pricePerUnit;

  const result = {
    pricePerUnit,
    variableCostPerUnit,
    fixedCosts,
    targetProfit,
    contributionMarginPerUnit,
    contributionMarginRatio,
    breakEvenUnits,
    breakEvenUnitsRoundedUp: Math.ceil(breakEvenUnits),
    breakEvenRevenue,
    targetUnits,
    targetUnitsRoundedUp: Math.ceil(targetUnits),
    targetRevenue,
    warnings: [],
    notes: [
      '单位边际贡献 = pricePerUnit - variableCostPerUnit；边际贡献率 = 单位边际贡献 / pricePerUnit。',
      '盈亏平衡销量 = fixedCosts / 单位边际贡献；达到目标利润的销量 = (fixedCosts + targetProfit) / 单位边际贡献。',
      '若按整数单位销售，至少需要向上取整；盈亏平衡收入按精确销量计算，可能因取整略有偏差。',
    ],
  };
  if (currency !== undefined) result.currency = currency;

  if (expectedUnits !== undefined) {
    const expectedProfit = expectedUnits * contributionMarginPerUnit - fixedCosts;
    const marginOfSafetyUnits = expectedUnits - breakEvenUnits;
    result.expectedUnits = expectedUnits;
    result.expectedProfit = expectedProfit;
    result.marginOfSafetyUnits = marginOfSafetyUnits;
    result.marginOfSafetyRatio = marginOfSafetyUnits / expectedUnits;
  }
  return result;
}
