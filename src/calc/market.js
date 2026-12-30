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

function optionalRange(value, key, min, max) {
  const number = optionalNumber(value, key);
  if (number !== undefined && (number < min || number > max)) {
    throw new Error(`"${key}" must be between ${min} and ${max}.`);
  }
  return number;
}

/**
 * Top-down TAM / SAM / SOM estimate.
 * Pure function: no persistence, no I/O, no data fetching.
 */
export function computeMarketSize(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Market-size input must be an object.');
  }

  const currency = optionalString(input.currency, 'currency');
  if (currency === undefined) {
    throw new Error('"currency" is required for market-size analysis, for example "CNY" or "USD".');
  }
  const tamInput = optionalNumber(input.tam, 'tam');
  const totalCustomers = optionalNumber(input.totalCustomers, 'totalCustomers');
  const penetrationRate = optionalRange(input.penetrationRate, 'penetrationRate', 0, 1);
  const annualSpend = optionalNumber(input.annualSpendPerCustomer, 'annualSpendPerCustomer');
  const serviceableShare = optionalRange(input.serviceableShare, 'serviceableShare', 0, 1);
  const obtainableShare = optionalRange(input.obtainableShare, 'obtainableShare', 0, 1);
  const annualGrowthRate = optionalNumber(input.annualGrowthRate, 'annualGrowthRate');
  const years = optionalInteger(input.years, 'years');

  const assumptions = [];
  const notes = [
    '所有市场金额均按 currency 的整单位表示；请先把“百万”或“亿”换算成整单位数值。',
    '市场规模测算取决于所列假设，使用前请做敏感性分析。',
  ];

  let tam;
  let derivation;
  const hasComponents = totalCustomers !== undefined
    || penetrationRate !== undefined
    || annualSpend !== undefined;
  if (tamInput !== undefined && hasComponents) {
    throw new Error('Provide either "tam" or the three component fields (totalCustomers, penetrationRate, annualSpendPerCustomer), not both.');
  }
  if (tamInput !== undefined) {
    if (tamInput < 0) throw new Error('"tam" must be greater than or equal to 0.');
    tam = tamInput;
    derivation = 'TAM 直接由 tam 提供。';
  } else {
    if (totalCustomers === undefined || penetrationRate === undefined || annualSpend === undefined) {
      throw new Error('Provide either "tam", or all three of "totalCustomers", "penetrationRate" and "annualSpendPerCustomer".');
    }
    if (totalCustomers < 0) throw new Error('"totalCustomers" must be greater than or equal to 0.');
    if (annualSpend < 0) throw new Error('"annualSpendPerCustomer" must be greater than or equal to 0.');
    tam = totalCustomers * penetrationRate * annualSpend;
    derivation = `TAM = totalCustomers × penetrationRate × annualSpendPerCustomer = ${totalCustomers} × ${penetrationRate} × ${annualSpend}。`;
  }

  const sam = tam * (serviceableShare ?? 1);
  const som = sam * (obtainableShare ?? 1);

  if (serviceableShare === undefined) {
    assumptions.push('未提供 serviceableShare，因此 SAM = TAM。');
  } else {
    assumptions.push(`serviceableShare = ${serviceableShare}。`);
  }
  if (obtainableShare === undefined) {
    assumptions.push('未提供 obtainableShare，因此 SOM = SAM。');
  } else {
    assumptions.push(`obtainableShare = ${obtainableShare}。`);
  }

  let forecast;
  if ((annualGrowthRate === undefined) !== (years === undefined)) {
    throw new Error('Provide both "annualGrowthRate" and "years" for a forecast, or neither.');
  }
  if (annualGrowthRate !== undefined) {
    if (annualGrowthRate <= -1) {
      throw new Error('"annualGrowthRate" must be greater than -1 (use decimals, for example 0.08 for 8%).');
    }
    if (years < 1 || years > 20) {
      throw new Error('"years" must be an integer between 1 and 20.');
    }
    const factor = (1 + annualGrowthRate) ** years;
    forecast = {
      years,
      annualGrowthRate,
      tam: tam * factor,
      sam: sam * factor,
      som: som * factor,
    };
    assumptions.push(`预测假设年增长率 ${annualGrowthRate} 在 ${years} 年内保持不变，且各层级份额不变。`);
  }

  const result = {
    tam,
    sam,
    som,
    serviceableShare: serviceableShare ?? 1,
    obtainableShare: obtainableShare ?? 1,
    derivation,
    assumptions,
    notes,
    currency,
  };
  if (forecast !== undefined) result.forecast = forecast;
  return result;
}
