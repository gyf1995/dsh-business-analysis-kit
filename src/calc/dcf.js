function optionalNumber(value, key) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`"${key}" must be a finite number.`);
  }
  return value;
}

function optionalInteger(value, key) {
  const number = optionalNumber(value, key);
  if (number !== undefined && !Number.isInteger(number)) {
    throw new Error(`"${key}" must be an integer.`);
  }
  return number;
}

function optionalString(value, key) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new Error(`"${key}" must be a string.`);
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/**
 * Discounted cash flow valuation with a Gordon-growth terminal value and a
 * two-variable sensitivity grid. Pure function: no persistence, no I/O.
 */
export function computeDcf(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('DCF input must be an object.');
  }

  const currency = optionalString(input.currency, 'currency');
  const baseFreeCashFlow = optionalNumber(input.baseFreeCashFlow, 'baseFreeCashFlow');
  const discountRate = optionalNumber(input.discountRate, 'discountRate');
  const growthRate = optionalNumber(input.growthRate, 'growthRate');
  const terminalGrowthRate = optionalNumber(input.terminalGrowthRate, 'terminalGrowthRate');
  const years = optionalInteger(input.years, 'years');
  const netDebt = optionalNumber(input.netDebt, 'netDebt') ?? 0;
  const sharesOutstanding = optionalNumber(input.sharesOutstanding, 'sharesOutstanding');

  if (baseFreeCashFlow === undefined) throw new Error('"baseFreeCashFlow" is required.');
  if (!(baseFreeCashFlow > 0)) throw new Error('"baseFreeCashFlow" must be greater than 0.');
  if (discountRate === undefined) throw new Error('"discountRate" is required.');
  if (!(discountRate > 0)) throw new Error('"discountRate" must be greater than 0.');
  if (growthRate === undefined) throw new Error('"growthRate" is required.');
  if (growthRate <= -1) throw new Error('"growthRate" must be greater than -1.');
  if (terminalGrowthRate === undefined) throw new Error('"terminalGrowthRate" is required.');
  if (terminalGrowthRate <= -1) throw new Error('"terminalGrowthRate" must be greater than -1.');
  if (discountRate <= terminalGrowthRate) {
    throw new Error('"discountRate" must be greater than "terminalGrowthRate".');
  }
  if (years === undefined) throw new Error('"years" is required.');
  if (years < 1 || years > 30) throw new Error('"years" must be an integer between 1 and 30.');
  if (sharesOutstanding !== undefined && !(sharesOutstanding > 0)) {
    throw new Error('"sharesOutstanding" must be greater than 0.');
  }

  const projections = [];
  let pvExplicit = 0;
  for (let year = 1; year <= years; year += 1) {
    const fcf = baseFreeCashFlow * (1 + growthRate) ** year;
    const discountFactor = 1 / (1 + discountRate) ** year;
    const presentValue = fcf * discountFactor;
    pvExplicit += presentValue;
    projections.push({ year, fcf, discountFactor, presentValue });
  }

  const finalFcf = projections[projections.length - 1].fcf;
  const terminalValue = finalFcf * (1 + terminalGrowthRate) / (discountRate - terminalGrowthRate);
  const pvTerminal = terminalValue / (1 + discountRate) ** years;
  const enterpriseValue = pvExplicit + pvTerminal;
  const equityValue = enterpriseValue - netDebt;
  const valuePerShare = sharesOutstanding !== undefined ? equityValue / sharesOutstanding : undefined;

  const discountDeltas = [-0.02, -0.01, 0, 0.01, 0.02];
  const terminalDeltas = [-0.01, -0.005, 0, 0.005, 0.01];
  const discountRates = discountDeltas.map((delta) => Math.round((discountRate + delta) * 10000) / 10000);
  const terminalGrowthRates = terminalDeltas.map((delta) => Math.round((terminalGrowthRate + delta) * 10000) / 10000);

  const enterpriseValues = [];
  const valuesPerShare = [];
  for (const rate of discountRates) {
    const evRow = [];
    const perShareRow = [];
    let pvExplicitForRate = 0;
    if (rate > 0) {
      for (const projection of projections) {
        pvExplicitForRate += projection.fcf / (1 + rate) ** projection.year;
      }
    }
    for (const growth of terminalGrowthRates) {
      if (!(rate > 0) || !(growth > -1) || rate <= growth) {
        evRow.push(null);
        if (sharesOutstanding !== undefined) perShareRow.push(null);
        continue;
      }
      const tv = finalFcf * (1 + growth) / (rate - growth);
      const ev = pvExplicitForRate + tv / (1 + rate) ** years;
      evRow.push(ev);
      if (sharesOutstanding !== undefined) perShareRow.push((ev - netDebt) / sharesOutstanding);
    }
    enterpriseValues.push(evRow);
    if (sharesOutstanding !== undefined) valuesPerShare.push(perShareRow);
  }

  const warnings = [];
  const notes = [
    'DCF 依赖对未来自由现金流的假设，结果对折现率（WACC）和永续增长率高度敏感；敏感性表仅作参考。',
    '明确预测期各年 FCF = baseFreeCashFlow × (1 + growthRate)^year。',
    '终端价值采用 Gordon 增长模型：TV = 最后一期 FCF × (1 + terminalGrowthRate) / (discountRate - terminalGrowthRate)。',
    '企业价值 = 明确预测期 FCF 现值 + 终端价值现值；股权价值 = 企业价值 - netDebt；每股价值 = 股权价值 / sharesOutstanding。',
  ];
  if (growthRate > discountRate) {
    warnings.push('明确预测期增长率高于折现率，结果对假设高度敏感。');
  }
  if (pvTerminal / enterpriseValue > 0.75) {
    notes.push('终端价值占企业价值的比例超过 75%，估值对永续增长假设尤其敏感。');
  }
  if (input.netDebt === undefined) notes.push('未提供 netDebt，按 0 处理。');
  if (sharesOutstanding === undefined) notes.push('未提供 sharesOutstanding，因此不计算每股价值。');

  const sensitivity = {
    discountRates,
    terminalGrowthRates,
    enterpriseValues,
  };
  if (sharesOutstanding !== undefined) sensitivity.valuesPerShare = valuesPerShare;

  const result = {
    baseFreeCashFlow,
    discountRate,
    growthRate,
    terminalGrowthRate,
    years,
    netDebt,
    projections,
    pvExplicit,
    terminalValue,
    pvTerminal,
    enterpriseValue,
    equityValue,
    sensitivity,
    warnings,
    notes,
  };
  if (currency !== undefined) result.currency = currency;
  if (sharesOutstanding !== undefined) result.sharesOutstanding = sharesOutstanding;
  if (valuePerShare !== undefined) result.valuePerShare = valuePerShare;
  return result;
}
