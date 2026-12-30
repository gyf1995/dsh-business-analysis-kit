window.__ModuleLoader__.load({
  id: 'dsh-business-analysis-kit',
  factory(require) {
    const React = require('react');
    const { useCallback, useEffect, useMemo, useRef, useState } = React;
    const h = React.createElement;

/* src/calc/finance.js */
const NUMERIC_FIELDS = [
  'currentAssets',
  'inventory',
  'cash',
  'accountsReceivable',
  'currentLiabilities',
  'totalAssets',
  'totalLiabilities',
  'totalEquity',
  'revenue',
  'cogs',
  'operatingIncome',
  'ebit',
  'interestExpense',
  'netIncome',
  'averageInventory',
  'averageAccountsReceivable',
  'averageTotalAssets',
  'averageTotalEquity',
  'priorRevenue',
  'priorNetIncome',
];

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
 * Compute standard financial ratios from supplied statement values.
 * Pure function: no persistence, no I/O, no data fetching.
 */
function computeFinancialRatios(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Financial ratio input must be an object.');
  }

  const currency = optionalString(input.currency, 'currency');
  const period = optionalString(input.period, 'period');
  const x = {};
  for (const key of NUMERIC_FIELDS) x[key] = optionalNumber(input[key], key);

  const metrics = [];
  const warnings = [];
  const notes = [
    '所有金额需使用同一币种和期间。',
    '缺少必需输入的指标会被省略。',
  ];

  const add = (key, label, value, unit, formula) => {
    metrics.push({ key, label, value, unit, formula });
  };

  const ratio = (key, label, numerator, denominator, denominatorName, formula, unit = 'ratio') => {
    if (numerator === undefined || denominator === undefined) return;
    if (denominator <= 0) {
      warnings.push(`${label} 已跳过：${denominatorName} 必须大于 0。`);
      return;
    }
    add(key, label, numerator / denominator, unit, formula);
  };

  const percent = (key, label, numerator, denominator, denominatorName, formula) => {
    if (numerator === undefined || denominator === undefined) return;
    if (denominator <= 0) {
      warnings.push(`${label} 已跳过：${denominatorName} 必须大于 0。`);
      return;
    }
    add(key, label, (numerator / denominator) * 100, 'percent', formula);
  };

  const difference = (a, b) => (a === undefined || b === undefined ? undefined : a - b);

  // Liquidity
  ratio('currentRatio', '流动比率（Current ratio）', x.currentAssets, x.currentLiabilities, 'currentLiabilities', 'currentAssets / currentLiabilities');
  ratio('quickRatio', '速动比率（Quick ratio）', difference(x.currentAssets, x.inventory), x.currentLiabilities, 'currentLiabilities', '(currentAssets - inventory) / currentLiabilities');
  ratio('cashRatio', '现金比率（Cash ratio）', x.cash, x.currentLiabilities, 'currentLiabilities', 'cash / currentLiabilities');

  // Leverage
  ratio('debtToAssets', '资产负债率（Debt-to-assets）', x.totalLiabilities, x.totalAssets, 'totalAssets', 'totalLiabilities / totalAssets');
  ratio('debtToEquity', '产权比率（Debt-to-equity）', x.totalLiabilities, x.totalEquity, 'totalEquity', 'totalLiabilities / totalEquity');
  ratio('equityRatio', '权益比率（Equity ratio）', x.totalEquity, x.totalAssets, 'totalAssets', 'totalEquity / totalAssets');
  const ebit = x.ebit ?? x.operatingIncome;
  if (x.interestExpense !== undefined && x.ebit === undefined && x.operatingIncome !== undefined) {
    notes.push('利息保障倍数使用 operatingIncome 作为 EBIT 近似值；如需精确值请传入 ebit。');
  }
  ratio('interestCoverage', '利息保障倍数（Interest coverage）', ebit, x.interestExpense, 'interestExpense', 'EBIT / interestExpense', 'times');

  // Profitability
  percent('grossMargin', '毛利率（Gross margin）', difference(x.revenue, x.cogs), x.revenue, 'revenue', '(revenue - cogs) / revenue');
  percent('operatingMargin', '营业利润率（Operating margin）', x.operatingIncome, x.revenue, 'revenue', 'operatingIncome / revenue');
  percent('netMargin', '净利率（Net margin）', x.netIncome, x.revenue, 'revenue', 'netIncome / revenue');

  const avgAssets = x.averageTotalAssets ?? x.totalAssets;
  const assetsBasis = x.averageTotalAssets !== undefined ? 'averageTotalAssets' : 'totalAssets';
  percent('roa', '总资产收益率（Return on assets）', x.netIncome, avgAssets, assetsBasis, `netIncome / ${assetsBasis}`);

  const avgEquity = x.averageTotalEquity ?? x.totalEquity;
  const equityBasis = x.averageTotalEquity !== undefined ? 'averageTotalEquity' : 'totalEquity';
  percent('roe', '净资产收益率（Return on equity）', x.netIncome, avgEquity, equityBasis, `netIncome / ${equityBasis}`);

  // Efficiency
  const avgInventory = x.averageInventory ?? x.inventory;
  const inventoryBasis = x.averageInventory !== undefined ? 'averageInventory' : 'inventory';
  ratio('inventoryTurnover', '存货周转率（Inventory turnover）', x.cogs, avgInventory, inventoryBasis, `cogs / ${inventoryBasis}`, 'times');
  if (x.cogs !== undefined && avgInventory !== undefined && avgInventory > 0 && x.cogs > 0) {
    add('inventoryDays', '存货周转天数（Inventory days）', 365 / (x.cogs / avgInventory), 'days', `365 / (cogs / ${inventoryBasis})`);
  }

  const avgReceivables = x.averageAccountsReceivable ?? x.accountsReceivable;
  const receivablesBasis = x.averageAccountsReceivable !== undefined ? 'averageAccountsReceivable' : 'accountsReceivable';
  ratio('receivablesTurnover', '应收账款周转率（Receivables turnover）', x.revenue, avgReceivables, receivablesBasis, `revenue / ${receivablesBasis}`, 'times');
  if (x.revenue !== undefined && avgReceivables !== undefined && avgReceivables > 0 && x.revenue > 0) {
    add('receivableDays', '应收账款周转天数（Receivable days）', 365 / (x.revenue / avgReceivables), 'days', `365 / (revenue / ${receivablesBasis})`);
  }

  ratio('assetTurnover', '总资产周转率（Asset turnover）', x.revenue, avgAssets, assetsBasis, `revenue / ${assetsBasis}`, 'times');

  // Growth
  percent('revenueGrowth', '营收增长率（Revenue growth）', difference(x.revenue, x.priorRevenue), x.priorRevenue, 'priorRevenue', '(revenue - priorRevenue) / priorRevenue');
  if (x.priorNetIncome !== undefined && x.priorNetIncome <= 0) {
    if (x.netIncome !== undefined) {
      warnings.push('净利润增长率已跳过：priorNetIncome 必须大于 0。');
    }
  } else {
    percent('netIncomeGrowth', '净利润增长率（Net income growth）', difference(x.netIncome, x.priorNetIncome), x.priorNetIncome, 'priorNetIncome', '(netIncome - priorNetIncome) / priorNetIncome');
  }

  if (metrics.length === 0) {
    throw new Error('No financial ratio could be computed. Provide complete pairs of inputs, for example currentAssets with currentLiabilities, revenue with netIncome, or totalLiabilities with totalAssets.');
  }

  const usedFallback = (x.averageInventory === undefined && x.inventory !== undefined && x.cogs !== undefined)
    || (x.averageAccountsReceivable === undefined && x.accountsReceivable !== undefined && x.revenue !== undefined)
    || (x.averageTotalAssets === undefined && x.totalAssets !== undefined && (x.revenue !== undefined || x.netIncome !== undefined))
    || (x.averageTotalEquity === undefined && x.totalEquity !== undefined && x.netIncome !== undefined);
  if (usedFallback) {
    notes.push('未提供 average* 输入时，周转率、ROA 和 ROE 使用期末余额。');
  }

  const result = { metrics, warnings, notes };
  if (currency !== undefined) result.currency = currency;
  if (period !== undefined) result.period = period;
  return result;
}


/* src/calc/market.js */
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
function computeMarketSize(input = {}) {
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


/* src/calc/scorecard.js */
/**
 * Normalized weighted scorecard.
 * Pure function: no persistence, no I/O, no data fetching.
 */
function computeScorecard(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Scorecard input must be an object.');
  }
  if (!Array.isArray(input.dimensions) || input.dimensions.length === 0) {
    throw new Error('"dimensions" must be a non-empty array of items with name, weight and score.');
  }
  if (input.dimensions.length > 30) {
    throw new Error('"dimensions" supports at most 30 items.');
  }

  const items = [];
  let totalWeight = 0;

  input.dimensions.forEach((dimension, index) => {
    if (!dimension || typeof dimension !== 'object' || Array.isArray(dimension)) {
      throw new Error(`dimensions[${index}] must be an object.`);
    }
    if (typeof dimension.name !== 'string' || dimension.name.trim() === '') {
      throw new Error(`dimensions[${index}].name must be a non-empty string.`);
    }
    if (typeof dimension.weight !== 'number' || !Number.isFinite(dimension.weight) || dimension.weight <= 0) {
      throw new Error(`dimensions[${index}].weight must be a finite number greater than 0.`);
    }
    if (typeof dimension.score !== 'number' || !Number.isFinite(dimension.score) || dimension.score < 0 || dimension.score > 100) {
      throw new Error(`dimensions[${index}].score must be a finite number between 0 and 100.`);
    }
    if (dimension.note !== undefined && typeof dimension.note !== 'string') {
      throw new Error(`dimensions[${index}].note must be a string.`);
    }

    totalWeight += dimension.weight;
    const item = {
      name: dimension.name.trim(),
      weight: dimension.weight,
      score: dimension.score,
    };
    if (dimension.note !== undefined && dimension.note.trim() !== '') item.note = dimension.note.trim();
    items.push(item);
  });

  if (!(totalWeight > 0)) {
    throw new Error('The sum of dimension weights must be greater than 0.');
  }

  const dimensions = items.map((item) => {
    const normalizedWeight = item.weight / totalWeight;
    return {
      ...item,
      normalizedWeight,
      weightedScore: item.score * normalizedWeight,
    };
  });

  const totalScore = dimensions.reduce((sum, item) => sum + item.weightedScore, 0);
  let rating;
  if (totalScore >= 80) rating = 'Strong';
  else if (totalScore >= 65) rating = 'Good';
  else if (totalScore >= 50) rating = 'Fair';
  else rating = 'Weak';

  const sortedByScore = [...dimensions].sort((a, b) => b.score - a.score);
  const strongest = sortedByScore[0];
  const weakest = sortedByScore[sortedByScore.length - 1];

  const warnings = [];
  const maxScore = Math.max(...dimensions.map((item) => item.score));
  const minScore = Math.min(...dimensions.map((item) => item.score));
  if (dimensions.length === 1) {
    warnings.push('仅提供了一个维度；最强项与最弱项相同。');
  } else if (maxScore === minScore) {
    warnings.push('所有维度得分相同；最强/最弱项按列表顺序标记，不具比较意义。');
  }

  return {
    totalScore,
    rating,
    dimensions,
    strongest: { name: strongest.name, score: strongest.score },
    weakest: { name: weakest.name, score: weakest.score },
    warnings,
    notes: [
      '权重已归一化为合计 1；得分刻度为 0–100。',
      '评级区间：Strong ≥ 80，Good ≥ 65，Fair ≥ 50，Weak < 50。',
      '评分卡是基于所给权重与得分的决策辅助，不是预测。',
    ],
  };
}


/* src/calc/dcf.js */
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
function computeDcf(input = {}) {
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


/* src/calc/breakeven.js */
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
function computeBreakEven(input = {}) {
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


/* src/calc/unit-economics.js */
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
function computeUnitEconomics(input = {}) {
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


/* src/format.js */
function fixed(value, digits = 2) {
  return Number(value).toFixed(digits);
}

function money(value) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
}

function cell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
}

function metricValue(metric) {
  switch (metric.unit) {
    case 'percent':
      return `${fixed(metric.value, 2)}%`;
    case 'times':
      return `${fixed(metric.value, 2)}x`;
    case 'days':
      return `${fixed(metric.value, 1)} 天`;
    default:
      return fixed(metric.value, 2);
  }
}

function appendWarningsAndNotes(lines, result) {
  if (Array.isArray(result.warnings) && result.warnings.length > 0) {
    lines.push('', '**警告 Warnings**');
    for (const warning of result.warnings) lines.push(`- ${warning}`);
  }
  if (Array.isArray(result.notes) && result.notes.length > 0) {
    lines.push('', '**说明 Notes**');
    for (const note of result.notes) lines.push(`- ${note}`);
  }
}

function renderFinancialRatios(result) {
  const lines = ['### 财务比率分析（Financial ratio analysis）'];
  const header = [
    result.currency ? `币种 Currency: ${result.currency}` : '',
    result.period ? `期间 Period: ${result.period}` : '',
  ].filter(Boolean);
  if (header.length > 0) lines.push(header.join(' | '));

  lines.push('', '| 指标 Metric | 数值 Value | 公式 Formula |', '|---|---:|---|');
  for (const metric of result.metrics) {
    lines.push(`| ${cell(metric.label)} | ${metricValue(metric)} | \`${cell(metric.formula)}\` |`);
  }
  appendWarningsAndNotes(lines, result);
  return lines.join('\n');
}

function withCurrency(value, currency) {
  return currency ? `${money(value)} ${currency}` : money(value);
}

function renderMarketSize(result) {
  const lines = ['### 市场规模测算（TAM / SAM / SOM）'];
  if (result.currency) lines.push(`币种 Currency: ${result.currency}`);

  lines.push(
    '',
    `- **TAM（总潜在市场 / Total Addressable Market）**: ${withCurrency(result.tam, result.currency)}`,
    `- **SAM（可服务市场 / Serviceable Available Market）**: ${withCurrency(result.sam, result.currency)}（serviceableShare = ${result.serviceableShare}）`,
    `- **SOM（可获得市场 / Serviceable Obtainable Market）**: ${withCurrency(result.som, result.currency)}（obtainableShare = ${result.obtainableShare}）`,
    '',
    `推导 Derivation: ${result.derivation}`,
  );

  if (result.forecast) {
    const { years, annualGrowthRate, tam, sam, som } = result.forecast;
    lines.push(
      '',
      `预测：${years} 年后（年增长率 ${fixed(annualGrowthRate * 100, 2)}%）：TAM ${withCurrency(tam, result.currency)}，SAM ${withCurrency(sam, result.currency)}，SOM ${withCurrency(som, result.currency)}。`,
    );
  }

  if (Array.isArray(result.assumptions) && result.assumptions.length > 0) {
    lines.push('', '**假设 Assumptions**');
    for (const assumption of result.assumptions) lines.push(`- ${assumption}`);
  }
  appendWarningsAndNotes(lines, result);
  return lines.join('\n');
}

function renderScorecard(result) {
  const ratingLabels = { Strong: '强', Good: '良好', Fair: '一般', Weak: '弱' };
  const lines = [
    '### 加权评分卡（Weighted scorecard）',
    '',
    '| 维度 Dimension | 权重 Weight | 归一化权重 Normalized | 得分（0-100）Score | 加权贡献 Weighted | 备注 Note |',
    '|---|---:|---:|---:|---:|---|',
  ];
  for (const dimension of result.dimensions) {
    lines.push(
      `| ${cell(dimension.name)} | ${fixed(dimension.weight, 2)} | ${fixed(dimension.normalizedWeight * 100, 1)}% | ${fixed(dimension.score, 1)} | ${fixed(dimension.weightedScore, 2)} | ${cell(dimension.note ?? '')} |`,
    );
  }
  lines.push(
    '',
    `**加权总分 Total score: ${fixed(result.totalScore, 2)} / 100 — ${result.rating}（${ratingLabels[result.rating] ?? result.rating}）**`,
    '',
    `最强项 Strongest: ${cell(result.strongest.name)}（${fixed(result.strongest.score, 1)}）；最弱项 Weakest: ${cell(result.weakest.name)}（${fixed(result.weakest.score, 1)}）。`,
  );
  appendWarningsAndNotes(lines, result);
  return lines.join('\n');
}

function renderKeyValueTable(lines, rows) {
  lines.push('', '| 项目 Item | 数值 Value |', '|---|---:|');
  for (const [label, value] of rows) lines.push(`| ${cell(label)} | ${cell(value)} |`);
}

function renderDcf(result) {
  const lines = ['### DCF 估值（Discounted Cash Flow）'];
  if (result.currency) lines.push(`币种 Currency: ${result.currency}`);

  const rows = [
    ['自由现金流基数 Base free cash flow', withCurrency(result.baseFreeCashFlow, result.currency)],
    ['明确预测期增长率 Growth rate', `${fixed(result.growthRate * 100, 2)}%`],
    ['折现率 Discount rate', `${fixed(result.discountRate * 100, 2)}%`],
    ['永续增长率 Terminal growth rate', `${fixed(result.terminalGrowthRate * 100, 2)}%`],
    ['预测年数 Years', String(result.years)],
    ['明确预测期现值 PV of explicit FCF', withCurrency(result.pvExplicit, result.currency)],
    ['终端价值 Terminal value', withCurrency(result.terminalValue, result.currency)],
    ['终端价值现值 PV of terminal value', withCurrency(result.pvTerminal, result.currency)],
    ['企业价值 Enterprise value', withCurrency(result.enterpriseValue, result.currency)],
    ['减：净债务 Net debt', withCurrency(result.netDebt, result.currency)],
    ['股权价值 Equity value', withCurrency(result.equityValue, result.currency)],
  ];
  if (result.valuePerShare !== undefined) {
    rows.push(['每股价值 Value per share', withCurrency(result.valuePerShare, result.currency)]);
  }
  renderKeyValueTable(lines, rows);

  lines.push('', '**预测明细 Projections**', '', '| 年份 Year | FCF | 折现因子 Discount factor | 现值 PV |', '|---:|---:|---:|---:|');
  for (const item of result.projections) {
    lines.push(`| ${item.year} | ${money(item.fcf)} | ${fixed(item.discountFactor, 4)} | ${money(item.presentValue)} |`);
  }

  const sensitivity = result.sensitivity;
  if (sensitivity) {
    lines.push('', '**敏感性表 Sensitivity（企业价值 Enterprise value）**', '');
    lines.push(`| 折现率 Discount rate \\ 永续增长率 Terminal growth | ${sensitivity.terminalGrowthRates.map((g) => `${fixed(g * 100, 2)}%`).join(' | ')} |`);
    lines.push(`|---|${sensitivity.terminalGrowthRates.map(() => '---:').join('|')}|`);
    sensitivity.enterpriseValues.forEach((row, index) => {
      const cells = row.map((value) => (value === null ? '—' : money(value)));
      lines.push(`| ${fixed(sensitivity.discountRates[index] * 100, 2)}% | ${cells.join(' | ')} |`);
    });
  }
  appendWarningsAndNotes(lines, result);
  return lines.join('\n');
}

function renderBreakEven(result) {
  const lines = ['### 盈亏平衡分析（Break-even analysis）'];
  if (result.currency) lines.push(`币种 Currency: ${result.currency}`);
  const rows = [
    ['单位售价 Price per unit', withCurrency(result.pricePerUnit, result.currency)],
    ['单位变动成本 Variable cost per unit', withCurrency(result.variableCostPerUnit, result.currency)],
    ['固定成本 Fixed costs', withCurrency(result.fixedCosts, result.currency)],
    ['目标利润 Target profit', withCurrency(result.targetProfit, result.currency)],
    ['单位边际贡献 Contribution margin per unit', withCurrency(result.contributionMarginPerUnit, result.currency)],
    ['边际贡献率 Contribution margin ratio', `${fixed(result.contributionMarginRatio * 100, 2)}%`],
    ['盈亏平衡销量 Break-even units', fixed(result.breakEvenUnits, 2)],
    ['盈亏平衡销量（向上取整） Break-even units (rounded up)', String(result.breakEvenUnitsRoundedUp)],
    ['盈亏平衡收入 Break-even revenue', withCurrency(result.breakEvenRevenue, result.currency)],
    ['目标销量 Target units', fixed(result.targetUnits, 2)],
    ['目标销量（向上取整） Target units (rounded up)', String(result.targetUnitsRoundedUp)],
    ['目标收入 Target revenue', withCurrency(result.targetRevenue, result.currency)],
  ];
  if (result.expectedUnits !== undefined) {
    rows.push(
      ['预期销量 Expected units', fixed(result.expectedUnits, 2)],
      ['预期利润 Expected profit', withCurrency(result.expectedProfit, result.currency)],
      ['安全边际（销量） Margin of safety (units)', fixed(result.marginOfSafetyUnits, 2)],
      ['安全边际率 Margin of safety ratio', `${fixed(result.marginOfSafetyRatio * 100, 2)}%`],
    );
  }
  renderKeyValueTable(lines, rows);
  appendWarningsAndNotes(lines, result);
  return lines.join('\n');
}

function renderUnitEconomics(result) {
  const lines = ['### 单位经济模型（Unit economics）'];
  if (result.currency) lines.push(`币种 Currency: ${result.currency}`);
  renderKeyValueTable(lines, [
    ['客户获取成本 CAC', withCurrency(result.cac, result.currency)],
    ['月度 ARPU ARPU (monthly)', withCurrency(result.arpuMonthly, result.currency)],
    ['毛利率 Gross margin', `${fixed(result.grossMargin * 100, 2)}%`],
    ['月流失率 Monthly churn rate', `${fixed(result.monthlyChurnRate * 100, 2)}%`],
    ['单客月度毛利 Monthly gross profit per customer', withCurrency(result.monthlyGrossProfitPerCustomer, result.currency)],
    ['平均客户生命周期 Average customer lifetime (months)', `${fixed(result.averageCustomerLifetimeMonths, 2)} 个月`],
    ['客户生命周期价值 LTV', withCurrency(result.ltv, result.currency)],
    ['LTV / CAC', `${fixed(result.ltvToCac, 2)}x`],
    ['CAC 回收期 CAC payback (months)', result.cacPaybackMonths === null ? '—' : `${fixed(result.cacPaybackMonths, 2)} 个月`],
  ]);
  appendWarningsAndNotes(lines, result);
  return lines.join('\n');
}


/* src/client/00-i18n.js */
const NS = 'business-analysis-kit';

const ZH_STRINGS = {
  'Business analysis': '商业分析',
  'Business analysis workbench': '商业分析工作台',
  'Methods, calculators, macro data and report export': '方法、计算、宏观数据与报告导出',
  'Back to chat': '返回对话',
  'Overview': '总览',
  'Analysis': '分析工具',
  'Data & reports': '数据与报告',
  'Financial ratios': '财务比率',
  'Market sizing': '市场规模',
  'Scorecard': '加权评分卡',
  'DCF valuation': 'DCF 估值',
  'Break-even': '盈亏平衡',
  'Unit economics': '单位经济',
  'Macro data': '宏观数据',
  'Report export': '报告导出',
  'Liquidity, leverage, profitability, efficiency and growth ratios.': '流动性、偿债能力、盈利能力、运营效率与成长性比率。',
  'Estimate TAM, SAM and SOM with an optional growth forecast.': '估算 TAM / SAM / SOM，可选增长预测。',
  'Weighted scoring with normalized weights, a rating, and strongest and weakest dimensions.': '归一化权重评分，给出评级、最强项与最弱项。',
  'DCF valuation with terminal value and a sensitivity grid.': 'DCF 估值，含终值与企业价值敏感性表。',
  'Break-even volume, revenue, target profit and margin of safety.': '盈亏平衡销量、收入、目标利润与安全边际。',
  'LTV, LTV/CAC and CAC payback for subscription businesses.': '订阅型业务的 LTV、LTV/CAC 与 CAC 回收期。',
  'World Bank macro indicators with source and retrieval date.': '世界银行宏观指标，带来源与获取日期。',
  'Export all computed results as Markdown, Word, PowerPoint, Excel or JSON.': '把已计算的模块导出为 Markdown、Word、PowerPoint、Excel 或 JSON。',
  'Calculate': '计算',
  'Load example': '载入示例',
  'Add dimension': '添加维度',
  'Remove': '删除',
  'Export report': '导出报告',
  'Download report': '下载报告',
  'Downloading…': '下载中…',
  'Fetch data': '获取数据',
  'Loading…': '加载中…',
  'Translate': '翻译',
  'Translation': '翻译',
  'Word meaning': '词义',
  'Translating…': '翻译中…',
  'Selected text is too long. Select a shorter passage.': '选中的文本过长，请选择较短的段落。',
  'Translation timed out. Please try again.': '翻译超时，请稍后重试。',
  'Translator is unavailable. Please try again later.': '翻译服务暂时不可用，请稍后再试。',
  'Translation failed. Please try again.': '翻译失败，请稍后重试。',
  'Refresh catalog': '刷新目录',
  'Calculated': '已计算',
  'Not calculated': '未计算',
  'Results': '结果',
  'Warnings and notes': '警告与说明',
  'Warnings': '警告',
  'Notes': '说明',
  'Assumptions': '假设',
  'Preview': '预览',
  'Run a calculation to see results here.': '完成一次计算后，结果会显示在这里。',
  'Enter inputs and click Calculate.': '输入数据后点击“计算”。',
  'Calculation failed': '计算失败',
  'No computed results yet. Run at least one calculator first.': '还没有计算结果，请先运行至少一个计算器。',
  'Include at least one computed module in the report.': '报告中至少需要一个已计算的模块。',
  'Report preview': '报告预览',
  'Report includes': '报告包含',
  'Assumptions and limitations': '假设与局限',
  'Data sources': '数据来源',
  'Disclaimer': '免责声明',
  'No data yet.': '暂无数据。',
  'Latest observation': '最新观测',
  'Indicator catalog': '指标目录',
  'Source': '来源',
  'Retrieved': '获取时间',
  'Generated': '生成时间',
  'Fetching World Bank data…': '正在获取世界银行数据…',
  'Data fetch failed': '数据获取失败',
  'Download failed': '下载失败',
  'Report generated. If a system Save dialog appears, confirm the location:': '报告已生成。若弹出系统“另存为”对话框，请确认保存位置：',
  'Report title': '报告标题',
  'Subtitle': '副标题',
  'Author': '作者',
  'Executive summary': '执行摘要',
  'Format': '格式',
  'Markdown': 'Markdown',
  'Word (.docx)': 'Word (.docx)',
  'PowerPoint (.pptx)': 'PowerPoint (.pptx)',
  'Excel (.xlsx)': 'Excel (.xlsx)',
  'JSON': 'JSON',
  'Currency': '币种',
  'Period': '期间',
  'Current assets': '流动资产',
  'Inventory': '存货',
  'Cash and cash equivalents': '现金及现金等价物',
  'Accounts receivable': '应收账款',
  'Current liabilities': '流动负债',
  'Total assets': '总资产',
  'Total liabilities': '总负债',
  'Total equity': '总权益',
  'Revenue': '营业收入',
  'Cost of goods sold': '营业成本',
  'Operating income': '营业利润',
  'EBIT': '息税前利润',
  'Interest expense': '利息费用',
  'Net income': '净利润',
  'Average inventory': '平均存货',
  'Average accounts receivable': '平均应收账款',
  'Average total assets': '平均总资产',
  'Average total equity': '平均总权益',
  'Prior-period revenue': '上期营业收入',
  'Prior-period net income': '上期净利润',
  'Total addressable market (TAM)': '总潜在市场（TAM）',
  'Total customers': '潜在客户总数',
  'Penetration rate (0-1)': '渗透率（0-1）',
  'Annual spend per customer': '单客户年支出',
  'Serviceable share (0-1)': '可服务比例（0-1）',
  'Obtainable share (0-1)': '可获得比例（0-1）',
  'Annual growth rate (0-1)': '年增长率（0-1）',
  'Forecast years': '预测年数',
  'Dimension name': '维度名称',
  'Weight': '权重',
  'Score (0-100)': '得分（0-100）',
  'Note': '备注',
  'Dimensions': '维度',
  'Base free cash flow': '自由现金流基数',
  'Discount rate (WACC, 0-1)': '折现率 WACC（0-1）',
  'Explicit-period growth rate (0-1)': '明确预测期增长率（0-1）',
  'Terminal growth rate (0-1)': '永续增长率（0-1）',
  'Net debt': '净债务',
  'Shares outstanding': '流通股数',
  'Price per unit': '单位售价',
  'Variable cost per unit': '单位变动成本',
  'Fixed costs': '固定成本',
  'Target profit': '目标利润',
  'Expected units': '预期销量',
  'CAC': '客户获取成本 CAC',
  'Monthly ARPU': '月度 ARPU',
  'Gross margin (0-1)': '毛利率（0-1）',
  'Monthly churn rate (0-1)': '月流失率（0-1）',
  'Countries (ISO3, comma separated)': '国家/地区代码（ISO3，逗号分隔）',
  'Indicators (aliases or codes, comma separated)': '指标（别名或代码，逗号分隔）',
  'Start year': '起始年份',
  'End year': '结束年份',
  'Metric': '指标',
  'Value': '数值',
  'Formula': '公式',
  'Item': '项目',
  'Total score': '总分',
  'Rating': '评级',
  'Strongest': '最强项',
  'Weakest': '最弱项',
  'Enterprise value': '企业价值',
  'Equity value': '股权价值',
  'Value per share': '每股价值',
  'PV of explicit FCF': '明确预测期现值',
  'Terminal value': '终值',
  'PV of terminal value': '终值现值',
  'Projections': '预测明细',
  'Projected free cash flow by year': '各年自由现金流预测',
  'Sensitivity': '敏感性',
  'Enterprise value sensitivity': '企业价值敏感性表',
  'Year': '年份',
  'FCF': '自由现金流 FCF',
  'Discount factor': '折现因子',
  'Present value': '现值',
  'Break-even units': '盈亏平衡销量',
  'Break-even revenue': '盈亏平衡收入',
  'Target units': '目标销量',
  'Target revenue': '目标收入',
  'Contribution margin per unit': '单位边际贡献',
  'Contribution margin ratio': '边际贡献率',
  'Expected profit': '预期利润',
  'Margin of safety ratio': '安全边际率',
  'LTV': '客户生命周期价值 LTV',
  'LTV/CAC': 'LTV / CAC',
  'CAC payback (months)': 'CAC 回收期（月）',
  'Average customer lifetime (months)': '平均客户生命周期（月）',
  'Monthly gross profit per customer': '单客月度毛利',
  'TAM': 'TAM（总潜在市场）',
  'SAM': 'SAM（可服务市场）',
  'SOM': 'SOM（可获得市场）',
  'Forecast': '预测',
  'Rating.Strong': '强',
  'Rating.Good': '良好',
  'Rating.Fair': '一般',
  'Rating.Weak': '弱',
  'Normalized': '归一化权重',
  'Weighted contribution': '加权贡献',
  'Alias': '别名',
  'Code': '代码',
  'Name': '名称',
  'Unit': '单位',
  'Latest values': '最新观测值',
  'World Bank indicator catalog': '世界银行指标目录',
  'No modules selected yet.': '尚未选择模块。',
  'TAM and component fields': 'TAM 与构成字段',
  'Provide either TAM or all three component fields, not both.': 'TAM 与三个构成字段只能选择一种提供方式。',
  'Report filename': '报告文件名（可选）',
  'Estimated values only.': '仅为估算结果。',
  'Clear results': '清空结果',
  'Clear all computed results?': '确定要清空所有已计算结果吗？',
  'modules': '个模块',
  'Global': '全局',
  'The workbench runs locally in your browser. Computed results are saved in this browser; macro data is fetched through the local DSH host from the World Bank Open Data API.': '工作台在浏览器本地计算；计算结果保存在当前浏览器；宏观数据通过本地 DSH Host 从世界银行开放数据 API 获取。',
  'Workbench inputs.': '工作台用户输入。',
  'All results are based on the inputs entered in the workbench; verify data sources and units before use.': '所有结果均基于工作台输入；使用前请核对数据来源与单位。',
  'This report is for analysis support only and does not constitute investment, legal or audit advice.': '本报告仅用于分析辅助，不构成投资、法律或审计意见。',
  'Generated from the computed modules in the business analysis workbench.': '由商业分析工作台中的已计算模块生成。',
};

const EN_STRINGS = Object.fromEntries(Object.keys(ZH_STRINGS).map((key) => [key, key]));
EN_STRINGS['Rating.Strong'] = 'Strong';
EN_STRINGS['Rating.Good'] = 'Good';
EN_STRINGS['Rating.Fair'] = 'Fair';
EN_STRINGS['Rating.Weak'] = 'Weak';

function useT(ctx) {
  const [, setRevision] = useState(0);
  useEffect(() => {
    if (!ctx.locale || typeof ctx.locale.subscribe !== 'function') return undefined;
    return ctx.locale.subscribe(() => setRevision((value) => value + 1));
  }, [ctx]);
  return ctx.locale.bind(NS);
}


/* src/client/10-ui.js */
const PANEL_ID = 'business-analysis';
const STORAGE_KEY = 'dsh.business-analysis-kit.workbench.v2';
const STATE_VERSION = 2;

const FINANCE_FIELD_KEYS = [
  'currentAssets', 'inventory', 'cash', 'accountsReceivable', 'currentLiabilities',
  'totalAssets', 'totalLiabilities', 'totalEquity',
  'revenue', 'cogs', 'operatingIncome', 'ebit', 'interestExpense', 'netIncome',
  'averageInventory', 'averageAccountsReceivable', 'averageTotalAssets', 'averageTotalEquity',
  'priorRevenue', 'priorNetIncome',
];

const FINANCE_FIELDS = [
  ['currency', 'Currency'],
  ['period', 'Period'],
  ['currentAssets', 'Current assets'],
  ['inventory', 'Inventory'],
  ['cash', 'Cash and cash equivalents'],
  ['accountsReceivable', 'Accounts receivable'],
  ['currentLiabilities', 'Current liabilities'],
  ['totalAssets', 'Total assets'],
  ['totalLiabilities', 'Total liabilities'],
  ['totalEquity', 'Total equity'],
  ['revenue', 'Revenue'],
  ['cogs', 'Cost of goods sold'],
  ['operatingIncome', 'Operating income'],
  ['ebit', 'EBIT'],
  ['interestExpense', 'Interest expense'],
  ['netIncome', 'Net income'],
  ['averageInventory', 'Average inventory'],
  ['averageAccountsReceivable', 'Average accounts receivable'],
  ['averageTotalAssets', 'Average total assets'],
  ['averageTotalEquity', 'Average total equity'],
  ['priorRevenue', 'Prior-period revenue'],
  ['priorNetIncome', 'Prior-period net income'],
];

const MARKET_FIELDS = [
  ['currency', 'Currency'],
  ['tam', 'Total addressable market (TAM)'],
  ['totalCustomers', 'Total customers'],
  ['penetrationRate', 'Penetration rate (0-1)'],
  ['annualSpendPerCustomer', 'Annual spend per customer'],
  ['serviceableShare', 'Serviceable share (0-1)'],
  ['obtainableShare', 'Obtainable share (0-1)'],
  ['annualGrowthRate', 'Annual growth rate (0-1)'],
  ['years', 'Forecast years'],
];

const DCF_FIELDS = [
  ['currency', 'Currency'],
  ['baseFreeCashFlow', 'Base free cash flow'],
  ['discountRate', 'Discount rate (WACC, 0-1)'],
  ['growthRate', 'Explicit-period growth rate (0-1)'],
  ['terminalGrowthRate', 'Terminal growth rate (0-1)'],
  ['years', 'Forecast years'],
  ['netDebt', 'Net debt'],
  ['sharesOutstanding', 'Shares outstanding'],
];

const BREAKEVEN_FIELDS = [
  ['currency', 'Currency'],
  ['pricePerUnit', 'Price per unit'],
  ['variableCostPerUnit', 'Variable cost per unit'],
  ['fixedCosts', 'Fixed costs'],
  ['targetProfit', 'Target profit'],
  ['expectedUnits', 'Expected units'],
];

const UNIT_FIELDS = [
  ['currency', 'Currency'],
  ['cac', 'CAC'],
  ['arpuMonthly', 'Monthly ARPU'],
  ['grossMargin', 'Gross margin (0-1)'],
  ['monthlyChurnRate', 'Monthly churn rate (0-1)'],
];

const TEXT_INPUT_KEYS = new Set(['currency', 'period']);

const NAV_GROUPS = [
  { title: null, items: ['overview'] },
  { title: 'Analysis', items: ['finance', 'market', 'scorecard', 'dcf', 'breakeven', 'unit'] },
  { title: 'Data & reports', items: ['macro', 'report'] },
];

const NAV_ITEMS = {
  overview: { label: 'Overview', icon: 'overview' },
  finance: { label: 'Financial ratios', icon: 'ratio' },
  market: { label: 'Market sizing', icon: 'market' },
  scorecard: { label: 'Scorecard', icon: 'scorecard' },
  dcf: { label: 'DCF valuation', icon: 'dcf' },
  breakeven: { label: 'Break-even', icon: 'breakeven' },
  unit: { label: 'Unit economics', icon: 'unit' },
  macro: { label: 'Macro data', icon: 'macro' },
  report: { label: 'Report export', icon: 'report' },
};

const ICON_PATHS = {
  overview: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  ratio: 'M4 20V10M10 20V6M16 20v-8M22 20V3M2 21h20',
  market: 'M3 20V4M3 20h18M7 16l4-5 3 3 5-6',
  scorecard: 'M4 6h16M4 12h16M4 18h16M8 6l-1 1 2 2 3-3M8 12l-1 1 2 2 3-3M8 18l-1 1 2 2 3-3',
  dcf: 'M4 19V5M4 19h16M7 15l4-5 3 3 4-6M16 7h4v4',
  breakeven: 'M4 20h16M6 16l10-10M12 6h5v5',
  unit: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM5 21c0-4 3-7 7-7s7 3 7 7',
  macro: 'M3 12h18M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5 7c2 2 4.5 3 7 3s5-1 7-3M5 17c2-2 4.5-3 7-3s5 1 7 3',
  report: 'M6 3h9l3 3v15H6zM15 3v4h4M9 11h6M9 15h6',
  brand: 'M4 22V12M10 22V7M16 22v-9M22 22V3M2 22h20M6 9l4-3 4 2 5-5',
};

function emptyFinanceInputs() {
  return {
    currency: 'CNY',
    period: '',
    ...Object.fromEntries(FINANCE_FIELD_KEYS.map((key) => [key, ''])),
  };
}

function makeDefaultState() {
  const now = new Date();
  return {
    version: STATE_VERSION,
    tab: 'overview',
    finance: { inputs: emptyFinanceInputs(), result: null, error: null },
    market: {
      inputs: {
        currency: 'CNY', tam: '', totalCustomers: '', penetrationRate: '', annualSpendPerCustomer: '',
        serviceableShare: '0.4', obtainableShare: '0.1', annualGrowthRate: '0.08', years: '3',
      },
      result: null,
      error: null,
    },
    scorecard: {
      dimensions: [
        { name: '', weight: '', score: '', note: '' },
      ],
      result: null,
      error: null,
    },
    dcf: {
      inputs: {
        currency: 'CNY', baseFreeCashFlow: '', discountRate: '0.10', growthRate: '0.08',
        terminalGrowthRate: '0.02', years: '5', netDebt: '', sharesOutstanding: '',
      },
      result: null,
      error: null,
    },
    breakeven: {
      inputs: {
        currency: 'CNY', pricePerUnit: '', variableCostPerUnit: '', fixedCosts: '', targetProfit: '', expectedUnits: '',
      },
      result: null,
      error: null,
    },
    unit: {
      inputs: { currency: 'CNY', cac: '', arpuMonthly: '', grossMargin: '0.8', monthlyChurnRate: '0.03' },
      result: null,
      error: null,
    },
    macro: {
      inputs: {
        countries: 'CHN', indicators: 'gdp_growth',
        startYear: String(now.getFullYear() - 9), endYear: String(now.getFullYear() - 1),
      },
      catalog: null,
      result: null,
      error: null,
      catalogError: null,
      loadingData: false,
      loadingCatalog: false,
    },
    report: {
      inputs: { title: '', subtitle: '', author: '', summary: '', format: 'docx', filename: '' },
      busy: false,
      error: null,
      message: null,
    },
  };
}

const EXAMPLES = {
  finance: {
    currency: 'CNY', period: 'FY2025',
    currentAssets: '600', inventory: '200', cash: '100', accountsReceivable: '150', currentLiabilities: '300',
    totalAssets: '1000', totalLiabilities: '400', totalEquity: '600',
    revenue: '1200', cogs: '720', operatingIncome: '180', ebit: '', interestExpense: '20', netIncome: '120',
    averageInventory: '180', averageAccountsReceivable: '160', averageTotalAssets: '950', averageTotalEquity: '580',
    priorRevenue: '1000', priorNetIncome: '100',
  },
  market: {
    currency: 'CNY', tam: '500000000', totalCustomers: '', penetrationRate: '', annualSpendPerCustomer: '',
    serviceableShare: '0.4', obtainableShare: '0.1', annualGrowthRate: '0.08', years: '3',
  },
  scorecard: {
    dimensions: [
      { name: 'Market attractiveness', weight: '30', score: '82', note: '' },
      { name: 'Competitive position', weight: '25', score: '68', note: '' },
      { name: 'Team & execution', weight: '25', score: '74', note: '' },
      { name: 'Financial health', weight: '20', score: '58', note: '' },
    ],
  },
  dcf: {
    currency: 'CNY', baseFreeCashFlow: '100000000', discountRate: '0.10', growthRate: '0.08',
    terminalGrowthRate: '0.02', years: '5', netDebt: '200000000', sharesOutstanding: '100000000',
  },
  breakeven: {
    currency: 'CNY', pricePerUnit: '50', variableCostPerUnit: '20', fixedCosts: '300000', targetProfit: '100000', expectedUnits: '20000',
  },
  unit: {
    currency: 'CNY', cac: '500', arpuMonthly: '100', grossMargin: '0.8', monthlyChurnRate: '0.03',
  },
  macro: {
    countries: 'CHN,USA', indicators: 'gdp_growth', startYear: String(new Date().getFullYear() - 9), endYear: String(new Date().getFullYear() - 1),
  },
};

function migrateState(saved) {
  const defaults = makeDefaultState();
  if (!saved || typeof saved !== 'object') return defaults;
  const next = { ...defaults };
  next.tab = typeof saved.tab === 'string' ? saved.tab : defaults.tab;
  for (const section of ['finance', 'market', 'dcf', 'breakeven', 'unit', 'macro', 'report']) {
    const source = saved[section];
    if (source && typeof source === 'object') {
      next[section] = {
        ...defaults[section],
        ...source,
        inputs: { ...defaults[section].inputs, ...(source.inputs && typeof source.inputs === 'object' ? source.inputs : {}) },
      };
    }
  }
  if (saved.scorecard && typeof saved.scorecard === 'object') {
    next.scorecard = {
      ...defaults.scorecard,
      ...saved.scorecard,
      dimensions: Array.isArray(saved.scorecard.dimensions) && saved.scorecard.dimensions.length > 0
        ? saved.scorecard.dimensions
        : defaults.scorecard.dimensions,
    };
  }
  next.macro.loadingData = false;
  next.macro.loadingCatalog = false;
  next.macro.catalogError = null;
  next.report.busy = false;
  next.report.message = null;
  return next;
}

function createWorkbenchStore() {
  let state;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    state = migrateState(raw ? JSON.parse(raw) : null);
  } catch {
    state = makeDefaultState();
  }
  const listeners = new Set();
  return {
    get: () => state,
    set(updater) {
      const next = typeof updater === 'function' ? updater(state) : updater;
      if (next === state) return;
      state = next;
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore quota */ }
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

function useWorkbenchStore(store) {
  const [value, setValue] = useState(() => store.get());
  useEffect(() => store.subscribe(() => setValue(store.get())), [store]);
  return value;
}

function setTab(store, tab) {
  store.set((state) => ({ ...state, tab }));
}

function setSectionInput(store, section, key, value) {
  store.set((state) => ({
    ...state,
    [section]: {
      ...state[section],
      inputs: { ...state[section].inputs, [key]: value },
      result: null,
      error: null,
      ...(section === 'macro' ? { catalog: state.macro.catalog } : {}),
    },
  }));
}

function setReportInput(store, key, value) {
  store.set((state) => ({
    ...state,
    report: { ...state.report, inputs: { ...state.report.inputs, [key]: value }, error: null, message: null },
  }));
}

function setExample(store, section) {
  store.set((state) => {
    if (section === 'scorecard') {
      return { ...state, scorecard: { dimensions: EXAMPLES.scorecard.dimensions.map((item) => ({ ...item })), result: null, error: null } };
    }
    return {
      ...state,
      [section]: {
        ...state[section],
        inputs: { ...state[section].inputs, ...EXAMPLES[section] },
        result: null,
        error: null,
      },
    };
  });
}

function toNumber(value) {
  if (value === '' || value === undefined || value === null) return undefined;
  const number = Number(String(value).replace(/,/g, '').trim());
  return Number.isFinite(number) ? number : NaN;
}

function numberArgs(inputs, keys) {
  const args = {};
  for (const key of keys) {
    const value = toNumber(inputs[key]);
    if (value !== undefined) args[key] = value;
  }
  const currency = String(inputs.currency || '').trim();
  if (currency) args.currency = currency;
  const period = String(inputs.period || '').trim();
  if (period) args.period = period;
  return args;
}

function cx(...values) {
  return values.filter(Boolean).join(' ');
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error);
}

const CSS_TEXT = `
.ba-root {
  display: flex; flex-direction: column; height: 100%; min-height: 0;
  background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
  font-family: system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif;
  font-size: 13px; line-height: 1.5;
}
.ba-root * { box-sizing: border-box; }
.ba-header { display: flex; align-items: center; gap: 12px; padding: 14px 20px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); }
.ba-brand { width: 34px; height: 34px; border-radius: 10px; background: var(--dsw-alias-bg-layer-2); display: flex; align-items: center; justify-content: center; color: var(--dsw-alias-brand-primary); flex: none; }
.ba-title { font-size: 16px; font-weight: 600; margin: 0; }
.ba-subtitle { color: var(--dsw-alias-label-secondary); font-size: 11.5px; margin-top: 2px; }
.ba-spacer { flex: 1; }
.ba-body { display: flex; flex: 1; min-height: 0; }
.ba-nav { width: 210px; flex: none; border-right: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); padding: 12px 8px; overflow: auto; }
.ba-nav-group-title { font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; color: var(--dsw-alias-label-secondary); padding: 12px 10px 5px; }
.ba-nav-item { display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; font: inherit; text-align: left; }
.ba-nav-item:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.ba-nav-item-active { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary); font-weight: 600; }
.ba-nav-icon { width: 16px; height: 16px; display: inline-flex; flex: none; }
.ba-nav-badge { margin-left: auto; width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-state-success-primary); }
.ba-content { flex: 1; min-width: 0; overflow: auto; padding: 20px 24px 48px; }
.ba-page { max-width: 1120px; margin: 0 auto; }
.ba-page-title { font-size: 18px; font-weight: 600; margin: 0 0 4px; }
.ba-page-desc { color: var(--dsw-alias-label-secondary); margin: 0 0 16px; font-size: 12.5px; }
.ba-section { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 16px 18px; margin-bottom: 16px; }
.ba-section-head { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 12px; }
.ba-section-title { font-size: 14px; font-weight: 600; margin: 0; }
.ba-section-desc { color: var(--dsw-alias-label-secondary); font-size: 12px; margin: 2px 0 0; }
.ba-section-actions { margin-left: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ba-fields { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px 14px; }
.ba-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ba-field-label { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.ba-input { width: 100%; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-label-primary); border-radius: 7px; padding: 6px 8px; font: inherit; }
.ba-input:focus { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -1px; }
.ba-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .7; }
.ba-btn { border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); border-radius: 8px; padding: 7px 12px; font: inherit; cursor: pointer; }
.ba-btn:hover { border-color: var(--dsw-alias-brand-primary); }
.ba-btn-primary { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); color: #fff; }
.ba-btn-ghost { background: transparent; }
.ba-btn-sm { padding: 4px 8px; font-size: 11.5px; border-radius: 6px; }
.ba-btn:disabled { opacity: .55; cursor: default; }
.ba-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ba-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 4px 0 14px; }
.ba-kpi { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 10px 12px; min-width: 0; }
.ba-kpi-label { font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.ba-kpi-value { font-size: 18px; font-weight: 600; margin-top: 4px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.ba-kpi-sub { font-size: 11px; color: var(--dsw-alias-label-secondary); margin-top: 2px; }
.ba-table-wrap { overflow-x: auto; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; }
.ba-table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
.ba-table th { text-align: left; font-weight: 600; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); padding: 7px 9px; white-space: nowrap; }
.ba-table td { padding: 7px 9px; border-top: 1px solid var(--dsw-alias-border-l1); vertical-align: top; }
.ba-table tr:hover td { background: var(--dsw-alias-bg-layer-2); }
.ba-notes { margin: 8px 0 0; padding-left: 18px; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.ba-notes li { margin: 3px 0; }
.ba-alert { border-radius: 8px; padding: 10px 12px; margin: 10px 0; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); font-size: 12px; }
.ba-alert-error { border-color: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); }
.ba-alert-success { border-color: var(--dsw-alias-state-success-primary); color: var(--dsw-alias-state-success-primary); }
.ba-alert-warn { border-color: var(--dsw-alias-state-warn-primary); color: var(--dsw-alias-state-warn-primary); }
.ba-empty { color: var(--dsw-alias-label-secondary); font-size: 12.5px; padding: 14px 0; }
.ba-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
.ba-card { display: flex; flex-direction: column; gap: 6px; text-align: left; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 14px 16px; color: inherit; cursor: pointer; font: inherit; }
.ba-card:hover { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); }
.ba-card-head { display: flex; align-items: center; gap: 8px; font-weight: 600; }
.ba-card-desc { color: var(--dsw-alias-label-secondary); font-size: 12px; margin: 0; }
.ba-card-status { margin-top: auto; padding-top: 6px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.ba-pill { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; font-size: 11px; border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1); }
.ba-pill-ok { color: var(--dsw-alias-state-success-primary); border-color: var(--dsw-alias-state-success-primary); }
.ba-pre { white-space: pre-wrap; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace; font-size: 11.5px; line-height: 1.5; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 12px; max-height: 520px; overflow: auto; margin: 0; }
.ba-bar-list { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.ba-bar-row { display: grid; grid-template-columns: minmax(100px, 180px) 1fr auto; gap: 8px; align-items: center; font-size: 12px; }
.ba-bar-track { height: 9px; background: var(--dsw-alias-bg-layer-2); border-radius: 999px; overflow: hidden; }
.ba-bar-fill { height: 100%; border-radius: 999px; background: var(--dsw-alias-brand-primary); }
.ba-bar-fill-negative { background: var(--dsw-alias-state-error-primary); }
.ba-bar-value { font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.ba-dimension-row { display: grid; grid-template-columns: 1.4fr .7fr .7fr 1.4fr auto; gap: 8px; align-items: end; margin-bottom: 8px; }
.ba-muted { color: var(--dsw-alias-label-secondary); }
.ba-small { font-size: 11.5px; }
.ba-mt { margin-top: 12px; }
.ba-page-footer { margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 11.5px; }
.ba-panel-icon { display: inline-flex; align-items: center; justify-content: center; }
@media (max-width: 920px) {
  .ba-body { flex-direction: column; }
  .ba-nav { width: auto; display: flex; flex-direction: row; gap: 4px; overflow-x: auto; border-right: 0; border-bottom: 1px solid var(--dsw-alias-border-l1); padding: 8px 10px; }
  .ba-nav-group { display: flex; align-items: center; gap: 4px; }
  .ba-nav-group-title { display: none; }
  .ba-nav-item { width: auto; white-space: nowrap; }
  .ba-content { padding: 14px 12px 32px; }
  .ba-header { padding: 10px 14px; }
  .ba-subtitle { display: none; }
  .ba-dimension-row { grid-template-columns: 1fr 1fr; }
  .ba-dimension-row > :last-child { justify-self: start; }
}
`;

const FOOTER_CSS = `
.ba-footer-entry { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 30px; min-width: 30px; padding: 0 6px; border: none; border-radius: 9px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; font: inherit; font-size: 12.5px; }
.ba-footer-entry:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.ba-footer-entry[aria-pressed="true"] { background: var(--dsw-specific-sidebar-nav-item-active); color: var(--dsw-alias-label-primary); }
.ba-footer-entry:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.ba-footer-entry-wide { padding: 0 10px; justify-content: flex-start; }
.ba-footer-entry-label { white-space: nowrap; }
`;

function Icon({ name, size = 16 }) {
  return h('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': true,
  }, h('path', { d: ICON_PATHS[name] || ICON_PATHS.brand }));
}

function Button({ children, onClick, variant, small, disabled, title }) {
  return h('button', {
    type: 'button',
    className: cx('ba-btn', variant === 'primary' && 'ba-btn-primary', variant === 'ghost' && 'ba-btn-ghost', small && 'ba-btn-sm'),
    onClick,
    disabled,
    title,
  }, children);
}

function Section({ title, description, actions, children }) {
  return h('section', { className: 'ba-section' },
    (title || description || actions) ? h('div', { className: 'ba-section-head' },
      h('div', null,
        title ? h('h2', { className: 'ba-section-title' }, title) : null,
        description ? h('p', { className: 'ba-section-desc' }, description) : null),
      actions ? h('div', { className: 'ba-section-actions' }, actions) : null) : null,
    children);
}

function Field({ label, children }) {
  return h('label', { className: 'ba-field' },
    h('span', { className: 'ba-field-label' }, label),
    children);
}

function NumberField({ label, value, onChange, placeholder }) {
  return h(Field, { label },
    h('input', {
      className: 'ba-input', type: 'text', inputMode: 'decimal', value: value ?? '',
      placeholder: placeholder ?? '', onChange: (event) => onChange(event.target.value),
    }));
}

function TextField({ label, value, onChange, placeholder }) {
  return h(Field, { label },
    h('input', {
      className: 'ba-input', type: 'text', value: value ?? '',
      placeholder: placeholder ?? '', onChange: (event) => onChange(event.target.value),
    }));
}

function SelectField({ label, value, onChange, options }) {
  return h(Field, { label },
    h('select', { className: 'ba-input', value, onChange: (event) => onChange(event.target.value) },
      options.map((option) => h('option', { key: option.value, value: option.value }, option.label))));
}

function KpiRow({ items }) {
  return h('div', { className: 'ba-kpis' }, items.map((item, index) => h('div', { className: 'ba-kpi', key: index },
    h('div', { className: 'ba-kpi-label' }, item.label),
    h('div', { className: 'ba-kpi-value' }, item.value),
    item.sub ? h('div', { className: 'ba-kpi-sub' }, item.sub) : null)));
}

function DataTable({ columns, rows }) {
  return h('div', { className: 'ba-table-wrap' },
    h('table', { className: 'ba-table' },
      h('thead', null, h('tr', null, columns.map((column, index) => h('th', { key: index }, column)))),
      h('tbody', null, rows.map((row, rowIndex) => h('tr', { key: rowIndex },
        row.map((cell, cellIndex) => h('td', { key: cellIndex }, cell)))))));
}

function NoteList({ title, items }) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return h('div', { className: 'ba-mt' },
    h('div', { className: 'ba-small ba-muted' }, title),
    h('ul', { className: 'ba-notes' }, items.map((item, index) => h('li', { key: index }, item))));
}

function ErrorBox({ message }) {
  if (!message) return null;
  return h('div', { className: 'ba-alert ba-alert-error' }, message);
}

function EmptyState({ children }) {
  return h('div', { className: 'ba-empty' }, children);
}


/* src/client/15-report.js */
function ratingText(rating, t) {
  const localized = t(`Rating.${rating}`);
  return localized === rating ? rating : `${rating}（${localized}）`;
}

function percentText(value, digits = 2) {
  if (value === undefined || value === null || !Number.isFinite(Number(value))) return '—';
  return `${Number(value).toFixed(digits)}%`;
}

function ratioText(value, digits = 2) {
  if (value === undefined || value === null || !Number.isFinite(Number(value))) return '—';
  return Number(value).toFixed(digits);
}

function financeSection(result, t) {
  const notes = [...(result.warnings || []), ...(result.notes || [])];
  return {
    heading: t('Financial ratios'),
    paragraphs: result.currency || result.period
      ? [`${result.currency ? `${t('Currency')}: ${result.currency}` : ''}${result.currency && result.period ? ' | ' : ''}${result.period ? `${t('Period')}: ${result.period}` : ''}`]
      : undefined,
    table: {
      columns: [t('Metric'), t('Value'), t('Formula')],
      rows: result.metrics.map((metric) => [metric.label, metricValue(metric), metric.formula]),
    },
    bullets: notes.length ? notes : undefined,
  };
}

function marketSection(result, t) {
  const rows = [
    [t('TAM'), withCurrency(result.tam, result.currency)],
    [t('SAM'), withCurrency(result.sam, result.currency)],
    [t('SOM'), withCurrency(result.som, result.currency)],
    [t('Serviceable share (0-1)'), String(result.serviceableShare)],
    [t('Obtainable share (0-1)'), String(result.obtainableShare)],
  ];
  const paragraphs = [];
  if (result.forecast) {
    const forecast = result.forecast;
    paragraphs.push(`${t('Forecast')} (${forecast.years} ${t('Year').toLowerCase()}, ${percentText(forecast.annualGrowthRate * 100)}): ${t('TAM')} ${withCurrency(forecast.tam, result.currency)}, ${t('SAM')} ${withCurrency(forecast.sam, result.currency)}, ${t('SOM')} ${withCurrency(forecast.som, result.currency)}.`);
  }
  return {
    heading: t('Market sizing'),
    paragraphs: paragraphs.length ? paragraphs : undefined,
    table: { columns: [t('Metric'), t('Value')], rows },
    bullets: [...(result.assumptions || []), ...(result.notes || [])],
  };
}

function scorecardSection(result, t) {
  return {
    heading: t('Scorecard'),
    paragraphs: [
      `${t('Total score')}: ${ratioText(result.totalScore)} / 100 — ${ratingText(result.rating, t)}.`,
      `${t('Strongest')}: ${result.strongest.name} (${ratioText(result.strongest.score, 1)}); ${t('Weakest')}: ${result.weakest.name} (${ratioText(result.weakest.score, 1)}).`,
    ],
    table: {
      columns: [t('Dimension name'), t('Weight'), t('Normalized') , t('Score (0-100)'), t('Weighted contribution'), t('Note')],
      rows: result.dimensions.map((dimension) => [
        dimension.name,
        ratioText(dimension.weight),
        percentText(dimension.normalizedWeight * 100, 1),
        ratioText(dimension.score, 1),
        ratioText(dimension.weightedScore),
        dimension.note || '',
      ]),
    },
    bullets: [...(result.warnings || []), ...(result.notes || [])],
  };
}

function dcfSections(result, t) {
  const rows = [
    [t('Base free cash flow'), withCurrency(result.baseFreeCashFlow, result.currency)],
    [t('Explicit-period growth rate (0-1)'), percentText(result.growthRate * 100)],
    [t('Discount rate (WACC, 0-1)'), percentText(result.discountRate * 100)],
    [t('Terminal growth rate (0-1)'), percentText(result.terminalGrowthRate * 100)],
    [t('Forecast years'), String(result.years)],
    [t('PV of explicit FCF'), withCurrency(result.pvExplicit, result.currency)],
    [t('Terminal value'), withCurrency(result.terminalValue, result.currency)],
    [t('PV of terminal value'), withCurrency(result.pvTerminal, result.currency)],
    [t('Enterprise value'), withCurrency(result.enterpriseValue, result.currency)],
    [t('Net debt'), withCurrency(result.netDebt, result.currency)],
    [t('Equity value'), withCurrency(result.equityValue, result.currency)],
  ];
  if (result.valuePerShare !== undefined) rows.push([t('Value per share'), withCurrency(result.valuePerShare, result.currency)]);
  const sections = [{
    heading: t('DCF valuation'),
    table: { columns: [t('Item'), t('Value')], rows },
    bullets: [...(result.warnings || []), ...(result.notes || [])],
  }];
  sections.push({
    heading: `${t('DCF valuation')} — ${t('Projections')}`,
    table: {
      columns: [t('Year'), t('FCF'), t('Discount factor'), t('Present value')],
      rows: result.projections.map((item) => [
        String(item.year),
        money(item.fcf),
        ratioText(item.discountFactor, 4),
        money(item.presentValue),
      ]),
    },
  });
  const sensitivity = result.sensitivity;
  if (sensitivity) {
    sections.push({
      heading: `${t('DCF valuation')} — ${t('Sensitivity')}`,
      table: {
        columns: [t('Discount rate (WACC, 0-1)'), ...sensitivity.terminalGrowthRates.map((rate) => percentText(rate * 100))],
        rows: sensitivity.enterpriseValues.map((row, index) => [
          percentText(sensitivity.discountRates[index] * 100),
          ...row.map((value) => (value === null ? '—' : money(value))),
        ]),
      },
      note: `${t('Enterprise value')} ${result.currency || ''}`.trim(),
    });
  }
  return sections;
}

function breakevenSection(result, t) {
  const rows = [
    [t('Price per unit'), withCurrency(result.pricePerUnit, result.currency)],
    [t('Variable cost per unit'), withCurrency(result.variableCostPerUnit, result.currency)],
    [t('Fixed costs'), withCurrency(result.fixedCosts, result.currency)],
    [t('Target profit'), withCurrency(result.targetProfit, result.currency)],
    [t('Contribution margin per unit'), withCurrency(result.contributionMarginPerUnit, result.currency)],
    [t('Contribution margin ratio'), percentText(result.contributionMarginRatio * 100)],
    [t('Break-even units'), ratioText(result.breakEvenUnits)],
    [t('Break-even revenue'), withCurrency(result.breakEvenRevenue, result.currency)],
    [t('Target units'), ratioText(result.targetUnits)],
    [t('Target revenue'), withCurrency(result.targetRevenue, result.currency)],
  ];
  if (result.expectedUnits !== undefined) {
    rows.push(
      [t('Expected units'), ratioText(result.expectedUnits)],
      [t('Expected profit'), withCurrency(result.expectedProfit, result.currency)],
      [t('Margin of safety ratio'), percentText(result.marginOfSafetyRatio * 100)],
    );
  }
  return {
    heading: t('Break-even'),
    table: { columns: [t('Item'), t('Value')], rows },
    bullets: [...(result.warnings || []), ...(result.notes || [])],
  };
}

function unitSection(result, t) {
  const rows = [
    [t('CAC'), withCurrency(result.cac, result.currency)],
    [t('Monthly ARPU'), withCurrency(result.arpuMonthly, result.currency)],
    [t('Gross margin (0-1)'), percentText(result.grossMargin * 100)],
    [t('Monthly churn rate (0-1)'), percentText(result.monthlyChurnRate * 100)],
    [t('Monthly gross profit per customer'), withCurrency(result.monthlyGrossProfitPerCustomer, result.currency)],
    [t('Average customer lifetime (months)'), ratioText(result.averageCustomerLifetimeMonths)],
    [t('LTV'), withCurrency(result.ltv, result.currency)],
    [t('LTV/CAC'), `${ratioText(result.ltvToCac)}x`],
    [t('CAC payback (months)'), result.cacPaybackMonths === null ? '—' : ratioText(result.cacPaybackMonths)],
  ];
  return {
    heading: t('Unit economics'),
    table: { columns: [t('Item'), t('Value')], rows },
    bullets: [...(result.warnings || []), ...(result.notes || [])],
  };
}

function groupMacroSeries(result) {
  const groups = new Map();
  for (const series of result.series || []) {
    if (!groups.has(series.indicatorCode)) {
      groups.set(series.indicatorCode, { name: series.indicatorName, unit: series.unit, series: [] });
    }
    groups.get(series.indicatorCode).series.push(series);
  }
  return groups;
}

function macroSections(result, t) {
  const sections = [];
  const groups = groupMacroSeries(result);
  for (const [code, group] of groups.entries()) {
    const countries = group.series.map((series) => ({
      name: series.countryName,
      code: series.countryCode,
      byYear: new Map(series.observations.map((item) => [item.year, item.value])),
    }));
    const years = [...new Set(group.series.flatMap((series) => series.observations.map((item) => item.year)))].sort((a, b) => a - b);
    sections.push({
      heading: `${t('Macro data')} — ${group.name} (${code})`,
      paragraphs: [`${t('Source')}: ${result.source} (${result.sourceUrl}) | ${t('Retrieved')}: ${result.retrievedAt}${group.unit ? ` | ${t('Unit')}: ${group.unit}` : ''}`],
      table: {
        columns: [t('Year'), ...countries.map((country) => `${country.name} (${country.code})`)],
        rows: years.map((year) => [
          String(year),
          ...countries.map((country) => {
            const value = country.byYear.get(year);
            return value === undefined ? '—' : new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value);
          }),
        ]),
      },
    });
  }
  return sections;
}

function buildReportModel(state, t) {
  const sections = [];
  if (state.finance.result) sections.push(financeSection(state.finance.result, t));
  if (state.market.result) sections.push(marketSection(state.market.result, t));
  if (state.scorecard.result) sections.push(scorecardSection(state.scorecard.result, t));
  if (state.dcf.result) sections.push(...dcfSections(state.dcf.result, t));
  if (state.breakeven.result) sections.push(breakevenSection(state.breakeven.result, t));
  if (state.unit.result) sections.push(unitSection(state.unit.result, t));
  if (state.macro.result) {
    sections.push(...macroSections(state.macro.result, t));
    const macroNotes = [...(state.macro.result.warnings || []), ...(state.macro.result.notes || [])];
    if (macroNotes.length > 0) {
      sections.push({
        heading: `${t('Macro data')} — ${t('Notes')}`,
        bullets: macroNotes,
      });
    }
  }
  if (sections.length === 0) return null;

  const inputs = state.report.inputs;
  const sources = [];
  if (state.macro.result) {
    sources.push(`${state.macro.result.source} (${state.macro.result.sourceUrl}), ${t('Retrieved')}: ${state.macro.result.retrievedAt}`);
  }
  return {
    title: String(inputs.title || '').trim() || t('Business analysis workbench'),
    subtitle: String(inputs.subtitle || '').trim() || undefined,
    author: String(inputs.author || '').trim() || undefined,
    generatedAt: new Date().toISOString(),
    summary: String(inputs.summary || '').trim() || t('Generated from the computed modules in the business analysis workbench.'),
    sections,
    assumptions: [
      t('All results are based on the inputs entered in the workbench; verify data sources and units before use.'),
    ],
    sources: [t('Workbench inputs.'), ...sources],
    disclaimer: t('This report is for analysis support only and does not constitute investment, legal or audit advice.'),
  };
}

function markdownCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function reportMarkdown(report, t) {
  const lines = [`# ${report.title}`];
  if (report.subtitle) lines.push('', `*${report.subtitle}*`);
  const meta = [];
  if (report.author) meta.push(`${t('Author')}: ${report.author}`);
  meta.push(`${t('Generated')}: ${report.generatedAt}`);
  lines.push('', meta.join(' | '));
  if (report.summary) lines.push('', `## ${t('Executive summary')}`, '', report.summary);
  for (const section of report.sections) {
    lines.push('', `## ${section.heading}`);
    if (section.paragraphs) for (const paragraph of section.paragraphs) lines.push('', paragraph);
    if (section.bullets) {
      lines.push('');
      for (const bullet of section.bullets) lines.push(`- ${bullet}`);
    }
    if (section.table) {
      lines.push('', `| ${section.table.columns.map(markdownCell).join(' | ')} |`, `| ${section.table.columns.map(() => '---').join(' | ')} |`);
      for (const row of section.table.rows) lines.push(`| ${row.map(markdownCell).join(' | ')} |`);
    }
    if (section.note) lines.push('', `> ${section.note}`);
  }
  if (report.assumptions) {
    lines.push('', `## ${t('Assumptions')}`);
    for (const item of report.assumptions) lines.push(`- ${item}`);
  }
  if (report.sources) {
    lines.push('', `## ${t('Data sources')}`);
    for (const item of report.sources) lines.push(`- ${item}`);
  }
  lines.push('', '---', '', `*${report.disclaimer}*`);
  return lines.join('\n');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function clientReportFilename(title, format) {
  const ext = { markdown: 'md', json: 'json', docx: 'docx', pptx: 'pptx', xlsx: 'xlsx' }[format] || 'md';
  const base = String(title || 'business-analysis-report').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'business-analysis-report';
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
  return `${base}-${stamp}.${ext}`;
}

async function downloadReport(report, format, t, filenameInput) {
  const baseName = String(filenameInput || '').trim();
  if (format === 'markdown' || format === 'json') {
    const text = format === 'markdown' ? reportMarkdown(report, t) : `${JSON.stringify(report, null, 2)}\n`;
    const blob = new Blob([text], { type: format === 'markdown' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8' });
    const filename = clientReportFilename(baseName || report.title, format);
    downloadBlob(blob, filename);
    return { via: 'client', filename };
  }
  try {
    const response = await fetch('/business-analysis-kit/report', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ report, format, ...(baseName ? { filename: baseName } : {}) }),
    });
    if (!response.ok) {
      let message = `HTTP ${response.status}`;
      try {
        const payload = await response.json();
        if (payload && payload.error) message = payload.error;
      } catch { /* ignore */ }
      throw new Error(message);
    }
    const blob = await response.blob();
    const header = response.headers.get('x-report-filename');
    const filename = header ? decodeURIComponent(header) : clientReportFilename(baseName || report.title, format);
    downloadBlob(blob, filename);
    return { via: 'host', filename };
  } catch (error) {
    throw error;
  }
}


/* src/client/20-pages.js */
function PageHeader({ title, description }) {
  return h(React.Fragment, null,
    h('h1', { className: 'ba-page-title' }, title),
    description ? h('p', { className: 'ba-page-desc' }, description) : null);
}

function InputGrid({ fields, inputs, onChange, t, textKeys = ['currency', 'period'] }) {
  return h('div', { className: 'ba-fields' },
    fields.map(([key, label]) => {
      const value = inputs[key] ?? '';
      if (textKeys.includes(key)) {
        return h(TextField, {
          key, label: t(label), value,
          onChange: (next) => onChange(key, next),
        });
      }
      return h(NumberField, {
        key, label: t(label), value,
        onChange: (next) => onChange(key, next),
      });
    }));
}

function NotesForResult({ result, t }) {
  return h(React.Fragment, null,
    h(NoteList, { title: t('Warnings'), items: result.warnings }),
    h(NoteList, { title: t('Notes'), items: result.notes }));
}

function computedModuleCount(state) {
  let count = 0;
  for (const section of ['finance', 'market', 'scorecard', 'dcf', 'breakeven', 'unit', 'macro']) {
    if (state[section] && state[section].result) count += 1;
  }
  return count;
}

function hasResultForTab(state, tab) {
  if (tab === 'overview') return false;
  if (tab === 'report') return computedModuleCount(state) > 0;
  return Boolean(state[tab] && state[tab].result);
}

const OVERVIEW_CARDS = [
  ['finance', 'Financial ratios', 'Liquidity, leverage, profitability, efficiency and growth ratios.'],
  ['market', 'Market sizing', 'Estimate TAM, SAM and SOM with an optional growth forecast.'],
  ['scorecard', 'Scorecard', 'Weighted scoring with normalized weights, a rating, and strongest and weakest dimensions.'],
  ['dcf', 'DCF valuation', 'DCF valuation with terminal value and a sensitivity grid.'],
  ['breakeven', 'Break-even', 'Break-even volume, revenue, target profit and margin of safety.'],
  ['unit', 'Unit economics', 'LTV, LTV/CAC and CAC payback for subscription businesses.'],
  ['macro', 'Macro data', 'World Bank macro indicators with source and retrieval date.'],
  ['report', 'Report export', 'Export all computed results as Markdown, Word, PowerPoint, Excel or JSON.'],
];

function OverviewPage({ state, store, t }) {
  const cards = OVERVIEW_CARDS.map(([id, label, description]) => h('button', {
    key: id, type: 'button', className: 'ba-card',
    onClick: () => setTab(store, id),
  },
  h('div', { className: 'ba-card-head' },
    h('span', { className: 'ba-nav-icon' }, h(Icon, { name: NAV_ITEMS[id].icon })),
    h('span', null, t(label))),
  h('p', { className: 'ba-card-desc' }, t(description)),
  h('div', { className: 'ba-card-status' },
    hasResultForTab(state, id)
      ? h('span', { className: 'ba-pill ba-pill-ok' },
        id === 'report' ? `${computedModuleCount(state)} ${t('modules')}` : t('Calculated'))
      : h('span', { className: 'ba-pill' }, t('Not calculated')))));
  return h('div', { className: 'ba-page' },
    h(PageHeader, {
      title: t('Business analysis workbench'),
      description: t('Methods, calculators, macro data and report export'),
    }),
    h('div', { className: 'ba-cards' }, cards),
    h('div', { className: 'ba-page-footer' }, t('The workbench runs locally in your browser. Computed results are saved in this browser; macro data is fetched through the local DSH host from the World Bank Open Data API.')));
}

function FinanceResultView({ result, t }) {
  const kpiMetrics = result.metrics.slice(0, 6);
  return h(React.Fragment, null,
    h(KpiRow, {
      items: kpiMetrics.map((metric) => ({
        label: metric.label,
        value: metricValue(metric),
        sub: metric.formula,
      })),
    }),
    h(DataTable, {
      columns: [t('Metric'), t('Value'), t('Formula')],
      rows: result.metrics.map((metric) => [metric.label, metricValue(metric), metric.formula]),
    }),
    h(NotesForResult, { result, t }));
}

function MarketResultView({ result, t }) {
  const items = [
    { label: t('TAM'), value: withCurrency(result.tam, result.currency) },
    { label: t('SAM'), value: withCurrency(result.sam, result.currency) },
    { label: t('SOM'), value: withCurrency(result.som, result.currency) },
  ];
  if (result.forecast) {
    items.push({
      label: `${t('Forecast')} · ${t('TAM')}`,
      value: withCurrency(result.forecast.tam, result.currency),
      sub: `${result.forecast.years} ${t('Year').toLowerCase()} @ ${percentText(result.forecast.annualGrowthRate * 100)}`,
    });
  }
  return h(React.Fragment, null,
    h(KpiRow, { items }),
    result.forecast
      ? h('p', { className: 'ba-small ba-muted' },
        `${t('Forecast')}: ${t('TAM')} ${withCurrency(result.forecast.tam, result.currency)} · ${t('SAM')} ${withCurrency(result.forecast.sam, result.currency)} · ${t('SOM')} ${withCurrency(result.forecast.som, result.currency)}`)
      : null,
    h(NoteList, { title: t('Assumptions'), items: [...(result.assumptions || []), ...(result.notes || [])] }));
}

function ScorecardResultView({ result, t }) {
  return h(React.Fragment, null,
    h(KpiRow, {
      items: [
        { label: t('Total score'), value: `${ratioText(result.totalScore)} / 100` },
        { label: t('Rating'), value: ratingText(result.rating, t) },
        { label: t('Strongest'), value: result.strongest.name, sub: ratioText(result.strongest.score, 1) },
        { label: t('Weakest'), value: result.weakest.name, sub: ratioText(result.weakest.score, 1) },
      ],
    }),
    h(DataTable, {
      columns: [t('Dimension name'), t('Weight'), t('Normalized'), t('Score (0-100)'), t('Weighted contribution'), t('Note')],
      rows: result.dimensions.map((dimension) => [
        dimension.name,
        ratioText(dimension.weight),
        percentText(dimension.normalizedWeight * 100, 1),
        ratioText(dimension.score, 1),
        ratioText(dimension.weightedScore),
        dimension.note || '',
      ]),
    }),
    h(NotesForResult, { result, t }));
}

function DcfResultView({ result, t }) {
  const items = [
    { label: t('Enterprise value'), value: withCurrency(result.enterpriseValue, result.currency) },
    { label: t('Equity value'), value: withCurrency(result.equityValue, result.currency) },
  ];
  if (result.valuePerShare !== undefined) {
    items.push({ label: t('Value per share'), value: withCurrency(result.valuePerShare, result.currency) });
  }
  items.push({ label: t('PV of explicit FCF'), value: withCurrency(result.pvExplicit, result.currency), sub: t('Terminal value') + ': ' + withCurrency(result.terminalValue, result.currency) });
  const sensitivity = result.sensitivity;
  return h(React.Fragment, null,
    h(KpiRow, { items }),
    h('div', { className: 'ba-mt ba-section-title' }, t('Projected free cash flow by year')),
    h(DataTable, {
      columns: [t('Year'), t('FCF'), t('Discount factor'), t('Present value')],
      rows: result.projections.map((item) => [
        String(item.year), money(item.fcf), ratioText(item.discountFactor, 4), money(item.presentValue),
      ]),
    }),
    sensitivity
      ? h(React.Fragment, null,
        h('div', { className: 'ba-mt ba-section-title' }, t('Enterprise value sensitivity')),
        h(DataTable, {
          columns: [t('Discount rate (WACC, 0-1)'), ...sensitivity.terminalGrowthRates.map((rate) => percentText(rate * 100))],
          rows: sensitivity.enterpriseValues.map((row, index) => [
            percentText(sensitivity.discountRates[index] * 100),
            ...row.map((value) => (value === null ? '—' : money(value))),
          ]),
        }),
        h('div', { className: 'ba-small ba-muted ba-mt' }, `${t('Enterprise value')} · ${result.currency || ''}`))
      : null,
    h(NotesForResult, { result, t }));
}

function BreakEvenResultView({ result, t }) {
  const items = [
    { label: t('Break-even units'), value: String(result.breakEvenUnitsRoundedUp), sub: ratioText(result.breakEvenUnits) },
    { label: t('Break-even revenue'), value: withCurrency(result.breakEvenRevenue, result.currency) },
    { label: t('Target units'), value: String(result.targetUnitsRoundedUp), sub: ratioText(result.targetUnits) },
    { label: t('Target revenue'), value: withCurrency(result.targetRevenue, result.currency) },
  ];
  if (result.expectedUnits !== undefined) {
    items.push(
      { label: t('Expected profit'), value: withCurrency(result.expectedProfit, result.currency) },
      { label: t('Margin of safety ratio'), value: percentText(result.marginOfSafetyRatio * 100) },
    );
  }
  const rows = [
    [t('Price per unit'), withCurrency(result.pricePerUnit, result.currency)],
    [t('Variable cost per unit'), withCurrency(result.variableCostPerUnit, result.currency)],
    [t('Fixed costs'), withCurrency(result.fixedCosts, result.currency)],
    [t('Target profit'), withCurrency(result.targetProfit, result.currency)],
    [t('Contribution margin per unit'), withCurrency(result.contributionMarginPerUnit, result.currency)],
    [t('Contribution margin ratio'), percentText(result.contributionMarginRatio * 100)],
    [t('Target units'), ratioText(result.targetUnits)],
    [t('Target revenue'), withCurrency(result.targetRevenue, result.currency)],
  ];
  return h(React.Fragment, null,
    h(KpiRow, { items }),
    h(DataTable, { columns: [t('Item'), t('Value')], rows }),
    h(NotesForResult, { result, t }));
}

function UnitResultView({ result, t }) {
  const items = [
    { label: t('LTV'), value: withCurrency(result.ltv, result.currency) },
    { label: t('LTV/CAC'), value: `${ratioText(result.ltvToCac)}x` },
    { label: t('CAC payback (months)'), value: result.cacPaybackMonths === null ? '—' : ratioText(result.cacPaybackMonths) },
  ];
  const rows = [
    [t('CAC'), withCurrency(result.cac, result.currency)],
    [t('Monthly ARPU'), withCurrency(result.arpuMonthly, result.currency)],
    [t('Gross margin (0-1)'), percentText(result.grossMargin * 100)],
    [t('Monthly churn rate (0-1)'), percentText(result.monthlyChurnRate * 100)],
    [t('Monthly gross profit per customer'), withCurrency(result.monthlyGrossProfitPerCustomer, result.currency)],
    [t('Average customer lifetime (months)'), ratioText(result.averageCustomerLifetimeMonths)],
  ];
  return h(React.Fragment, null,
    h(KpiRow, { items }),
    h(DataTable, { columns: [t('Item'), t('Value')], rows }),
    h(NotesForResult, { result, t }));
}

function MacroGroupView({ code, group, t }) {
  const latest = group.series.map((series) => ({
    series,
    last: series.observations[series.observations.length - 1],
  })).filter((item) => item.last);
  const maxAbs = Math.max(1, ...latest.map((item) => Math.abs(item.last.value)));
  const countries = group.series.map((series) => ({
    name: series.countryName,
    code: series.countryCode,
    byYear: new Map(series.observations.map((item) => [item.year, item.value])),
  }));
  const years = [...new Set(group.series.flatMap((series) => series.observations.map((item) => item.year)))].sort((a, b) => a - b);
  return h('div', { className: 'ba-mt' },
    h('div', { className: 'ba-row' },
      h('h3', { style: { fontSize: '13px', margin: 0 } }, `${group.name} (${code})`),
      group.unit ? h('span', { className: 'ba-pill' }, `${t('Unit')}: ${group.unit}`) : null),
    h('div', { className: 'ba-bar-list' },
      latest.map(({ series, last }) => {
        const width = Math.min(100, (Math.abs(last.value) / maxAbs) * 100);
        const negative = last.value < 0;
        return h('div', { className: 'ba-bar-row', key: series.countryCode },
          h('span', null, `${series.countryName} (${series.countryCode})`),
          h('div', { className: 'ba-bar-track' },
            h('div', {
              className: cx('ba-bar-fill', negative && 'ba-bar-fill-negative'),
              style: { width: `${width}%` },
            })),
          h('span', { className: 'ba-bar-value' },
            `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(last.value)} (${last.year})`));
      })),
    h('div', { className: 'ba-mt' },
      h(DataTable, {
        columns: [t('Year'), ...countries.map((country) => `${country.name} (${country.code})`)],
        rows: years.map((year) => [
          String(year),
          ...countries.map((country) => {
            const value = country.byYear.get(year);
            return value === undefined ? '—' : new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value);
          }),
        ]),
      })));
}

function MacroResultView({ result, t }) {
  const groups = groupMacroSeries(result);
  return h(React.Fragment, null,
    h('div', { className: 'ba-small ba-muted' },
      `${t('Source')}: ${result.source} (${result.sourceUrl}) · ${t('Retrieved')}: ${result.retrievedAt}`),
    groups.size === 0
      ? h(EmptyState, null, t('No data yet.'))
      : [...groups.entries()].map(([code, group]) => h(MacroGroupView, { key: code, code, group, t })),
    h(NoteList, { title: t('Warnings'), items: result.warnings }),
    h(NoteList, { title: t('Notes'), items: result.notes }));
}

function FinancePage({ state, store, t }) {
  const section = state.finance;
  const onChange = (key, value) => setSectionInput(store, 'finance', key, value);
  const calculate = () => {
    try {
      const result = computeFinancialRatios(numberArgs(section.inputs, FINANCE_FIELD_KEYS));
      store.set((current) => ({ ...current, finance: { ...current.finance, result, error: null } }));
    } catch (error) {
      store.set((current) => ({ ...current, finance: { ...current.finance, result: null, error: errorText(error) } }));
    }
  };
  return h('div', { className: 'ba-page' },
    h(PageHeader, { title: t('Financial ratios'), description: t('Liquidity, leverage, profitability, efficiency and growth ratios.') }),
    h(Section, {
      title: t('Financial ratios'),
      actions: [
        h(Button, { key: 'example', small: true, variant: 'ghost', onClick: () => setExample(store, 'finance') }, t('Load example')),
        h(Button, { key: 'calc', small: true, variant: 'primary', onClick: calculate }, t('Calculate')),
      ],
    },
    h(InputGrid, { fields: FINANCE_FIELDS, inputs: section.inputs, onChange, t }),
    h('p', { className: 'ba-small ba-muted ba-mt' }, t('Enter inputs and click Calculate.'))),
    h(Section, { title: t('Results') },
      h(ErrorBox, { message: section.error }),
      section.result
        ? h(FinanceResultView, { result: section.result, t })
        : h(EmptyState, null, t('Run a calculation to see results here.'))));
}

function MarketPage({ state, store, t }) {
  const section = state.market;
  const onChange = (key, value) => setSectionInput(store, 'market', key, value);
  const calculate = () => {
    try {
      const result = computeMarketSize(numberArgs(section.inputs, [
        'tam', 'totalCustomers', 'penetrationRate', 'annualSpendPerCustomer',
        'serviceableShare', 'obtainableShare', 'annualGrowthRate', 'years',
      ]));
      store.set((current) => ({ ...current, market: { ...current.market, result, error: null } }));
    } catch (error) {
      store.set((current) => ({ ...current, market: { ...current.market, result: null, error: errorText(error) } }));
    }
  };
  return h('div', { className: 'ba-page' },
    h(PageHeader, { title: t('Market sizing'), description: t('Estimate TAM, SAM and SOM with an optional growth forecast.') }),
    h(Section, {
      title: t('Market sizing'),
      description: t('Provide either TAM or all three component fields, not both.'),
      actions: [
        h(Button, { key: 'example', small: true, variant: 'ghost', onClick: () => setExample(store, 'market') }, t('Load example')),
        h(Button, { key: 'calc', small: true, variant: 'primary', onClick: calculate }, t('Calculate')),
      ],
    },
    h(InputGrid, { fields: MARKET_FIELDS, inputs: section.inputs, onChange, t, textKeys: ['currency'] })),
    h(Section, { title: t('Results') },
      h(ErrorBox, { message: section.error }),
      section.result
        ? h(MarketResultView, { result: section.result, t })
        : h(EmptyState, null, t('Run a calculation to see results here.'))));
}

function ScorecardPage({ state, store, t }) {
  const section = state.scorecard;
  const updateRow = (index, key, value) => {
    store.set((current) => ({
      ...current,
      scorecard: {
        ...current.scorecard,
        dimensions: current.scorecard.dimensions.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)),
        result: null,
        error: null,
      },
    }));
  };
  const addRow = () => {
    store.set((current) => ({
      ...current,
      scorecard: {
        ...current.scorecard,
        dimensions: [...current.scorecard.dimensions, { name: '', weight: '', score: '', note: '' }],
        result: null,
        error: null,
      },
    }));
  };
  const removeRow = (index) => {
    store.set((current) => {
      const dimensions = current.scorecard.dimensions.filter((_, rowIndex) => rowIndex !== index);
      return {
        ...current,
        scorecard: {
          ...current.scorecard,
          dimensions: dimensions.length > 0 ? dimensions : [{ name: '', weight: '', score: '', note: '' }],
          result: null,
          error: null,
        },
      };
    });
  };
  const calculate = () => {
    try {
      const rows = section.dimensions
        .filter((row) => [row.name, row.weight, row.score, row.note].some((value) => String(value ?? '').trim() !== ''))
        .map((row) => ({
          name: String(row.name ?? '').trim(),
          weight: toNumber(row.weight),
          score: toNumber(row.score),
          note: String(row.note ?? '').trim() || undefined,
        }));
      const result = computeScorecard({ dimensions: rows });
      store.set((current) => ({ ...current, scorecard: { ...current.scorecard, result, error: null } }));
    } catch (error) {
      store.set((current) => ({ ...current, scorecard: { ...current.scorecard, result: null, error: errorText(error) } }));
    }
  };
  return h('div', { className: 'ba-page' },
    h(PageHeader, { title: t('Scorecard'), description: t('Weighted scoring with normalized weights, a rating, and strongest and weakest dimensions.') }),
    h(Section, {
      title: t('Dimensions'),
      actions: [
        h(Button, { key: 'add', small: true, variant: 'ghost', onClick: addRow }, t('Add dimension')),
        h(Button, { key: 'example', small: true, variant: 'ghost', onClick: () => setExample(store, 'scorecard') }, t('Load example')),
        h(Button, { key: 'calc', small: true, variant: 'primary', onClick: calculate }, t('Calculate')),
      ],
    },
    h('div', { className: 'ba-dimension-row ba-small ba-muted' },
      h('span', null, t('Dimension name')),
      h('span', null, t('Weight')),
      h('span', null, t('Score (0-100)')),
      h('span', null, t('Note')),
      h('span', null, '')),
    section.dimensions.map((row, index) => h('div', { className: 'ba-dimension-row', key: index },
      h('input', {
        className: 'ba-input', type: 'text', value: row.name ?? '',
        'aria-label': t('Dimension name'), placeholder: t('Dimension name'),
        onChange: (event) => updateRow(index, 'name', event.target.value),
      }),
      h('input', {
        className: 'ba-input', type: 'text', inputMode: 'decimal', value: row.weight ?? '',
        'aria-label': t('Weight'), placeholder: t('Weight'),
        onChange: (event) => updateRow(index, 'weight', event.target.value),
      }),
      h('input', {
        className: 'ba-input', type: 'text', inputMode: 'decimal', value: row.score ?? '',
        'aria-label': t('Score (0-100)'), placeholder: '0-100',
        onChange: (event) => updateRow(index, 'score', event.target.value),
      }),
      h('input', {
        className: 'ba-input', type: 'text', value: row.note ?? '',
        'aria-label': t('Note'), placeholder: t('Note'),
        onChange: (event) => updateRow(index, 'note', event.target.value),
      }),
      h(Button, { small: true, variant: 'ghost', onClick: () => removeRow(index) }, t('Remove'))))),
    h(Section, { title: t('Results') },
      h(ErrorBox, { message: section.error }),
      section.result
        ? h(ScorecardResultView, { result: section.result, t })
        : h(EmptyState, null, t('Run a calculation to see results here.'))));
}

function DcfPage({ state, store, t }) {
  const section = state.dcf;
  const onChange = (key, value) => setSectionInput(store, 'dcf', key, value);
  const calculate = () => {
    try {
      const result = computeDcf(numberArgs(section.inputs, [
        'baseFreeCashFlow', 'discountRate', 'growthRate', 'terminalGrowthRate', 'years', 'netDebt', 'sharesOutstanding',
      ]));
      store.set((current) => ({ ...current, dcf: { ...current.dcf, result, error: null } }));
    } catch (error) {
      store.set((current) => ({ ...current, dcf: { ...current.dcf, result: null, error: errorText(error) } }));
    }
  };
  return h('div', { className: 'ba-page' },
    h(PageHeader, { title: t('DCF valuation'), description: t('DCF valuation with terminal value and a sensitivity grid.') }),
    h(Section, {
      title: t('DCF valuation'),
      actions: [
        h(Button, { key: 'example', small: true, variant: 'ghost', onClick: () => setExample(store, 'dcf') }, t('Load example')),
        h(Button, { key: 'calc', small: true, variant: 'primary', onClick: calculate }, t('Calculate')),
      ],
    },
    h(InputGrid, { fields: DCF_FIELDS, inputs: section.inputs, onChange, t, textKeys: ['currency'] })),
    h(Section, { title: t('Results') },
      h(ErrorBox, { message: section.error }),
      section.result
        ? h(DcfResultView, { result: section.result, t })
        : h(EmptyState, null, t('Run a calculation to see results here.'))));
}

function BreakEvenPage({ state, store, t }) {
  const section = state.breakeven;
  const onChange = (key, value) => setSectionInput(store, 'breakeven', key, value);
  const calculate = () => {
    try {
      const result = computeBreakEven(numberArgs(section.inputs, [
        'pricePerUnit', 'variableCostPerUnit', 'fixedCosts', 'targetProfit', 'expectedUnits',
      ]));
      store.set((current) => ({ ...current, breakeven: { ...current.breakeven, result, error: null } }));
    } catch (error) {
      store.set((current) => ({ ...current, breakeven: { ...current.breakeven, result: null, error: errorText(error) } }));
    }
  };
  return h('div', { className: 'ba-page' },
    h(PageHeader, { title: t('Break-even'), description: t('Break-even volume, revenue, target profit and margin of safety.') }),
    h(Section, {
      title: t('Break-even'),
      actions: [
        h(Button, { key: 'example', small: true, variant: 'ghost', onClick: () => setExample(store, 'breakeven') }, t('Load example')),
        h(Button, { key: 'calc', small: true, variant: 'primary', onClick: calculate }, t('Calculate')),
      ],
    },
    h(InputGrid, { fields: BREAKEVEN_FIELDS, inputs: section.inputs, onChange, t, textKeys: ['currency'] })),
    h(Section, { title: t('Results') },
      h(ErrorBox, { message: section.error }),
      section.result
        ? h(BreakEvenResultView, { result: section.result, t })
        : h(EmptyState, null, t('Run a calculation to see results here.'))));
}

function UnitEconomicsPage({ state, store, t }) {
  const section = state.unit;
  const onChange = (key, value) => setSectionInput(store, 'unit', key, value);
  const calculate = () => {
    try {
      const result = computeUnitEconomics(numberArgs(section.inputs, [
        'cac', 'arpuMonthly', 'grossMargin', 'monthlyChurnRate',
      ]));
      store.set((current) => ({ ...current, unit: { ...current.unit, result, error: null } }));
    } catch (error) {
      store.set((current) => ({ ...current, unit: { ...current.unit, result: null, error: errorText(error) } }));
    }
  };
  return h('div', { className: 'ba-page' },
    h(PageHeader, { title: t('Unit economics'), description: t('LTV, LTV/CAC and CAC payback for subscription businesses.') }),
    h(Section, {
      title: t('Unit economics'),
      actions: [
        h(Button, { key: 'example', small: true, variant: 'ghost', onClick: () => setExample(store, 'unit') }, t('Load example')),
        h(Button, { key: 'calc', small: true, variant: 'primary', onClick: calculate }, t('Calculate')),
      ],
    },
    h(InputGrid, { fields: UNIT_FIELDS, inputs: section.inputs, onChange, t, textKeys: ['currency'] })),
    h(Section, { title: t('Results') },
      h(ErrorBox, { message: section.error }),
      section.result
        ? h(UnitResultView, { result: section.result, t })
        : h(EmptyState, null, t('Run a calculation to see results here.'))));
}

function MacroPage({ state, store, t }) {
  const section = state.macro;
  const catalogRequested = useRef(false);
  const fetchCatalog = useCallback(async () => {
    store.set((current) => ({ ...current, macro: { ...current.macro, loadingCatalog: true, catalogError: null } }));
    try {
      const response = await fetch('/business-analysis-kit/macro?mode=catalog', { credentials: 'same-origin' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload && payload.error ? payload.error : `HTTP ${response.status}`);
      store.set((current) => ({ ...current, macro: { ...current.macro, catalog: payload.catalog, loadingCatalog: false, catalogError: null } }));
    } catch (error) {
      store.set((current) => ({ ...current, macro: { ...current.macro, loadingCatalog: false, catalogError: errorText(error) } }));
    }
  }, [store]);
  useEffect(() => {
    if (!store.get().macro.catalog && !catalogRequested.current) {
      catalogRequested.current = true;
      void fetchCatalog();
    }
  }, [fetchCatalog, store]);
  const fetchData = async () => {
    const inputs = store.get().macro.inputs;
    const params = new URLSearchParams();
    params.set('countries', inputs.countries || '');
    params.set('indicators', inputs.indicators || '');
    if (inputs.startYear) params.set('startYear', inputs.startYear);
    if (inputs.endYear) params.set('endYear', inputs.endYear);
    store.set((current) => ({ ...current, macro: { ...current.macro, loadingData: true, error: null, result: null } }));
    try {
      const response = await fetch(`/business-analysis-kit/macro?${params.toString()}`, { credentials: 'same-origin' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload && payload.error ? payload.error : `HTTP ${response.status}`);
      store.set((current) => ({ ...current, macro: { ...current.macro, result: payload, loadingData: false, error: null } }));
    } catch (error) {
      store.set((current) => ({ ...current, macro: { ...current.macro, loadingData: false, error: errorText(error) } }));
    }
  };
  const onChange = (key, value) => setSectionInput(store, 'macro', key, value);
  const macroFields = [
    ['countries', 'Countries (ISO3, comma separated)'],
    ['indicators', 'Indicators (aliases or codes, comma separated)'],
    ['startYear', 'Start year'],
    ['endYear', 'End year'],
  ];
  const inputSection = h(Section, {
    title: t('Macro data'),
    actions: [
      h(Button, { key: 'example', small: true, variant: 'ghost', onClick: () => setExample(store, 'macro') }, t('Load example')),
      h(Button, { key: 'fetch', small: true, variant: 'primary', disabled: section.loadingData, onClick: () => { void fetchData(); } },
        section.loadingData ? t('Fetching World Bank data…') : t('Fetch data')),
    ],
  },
  h(InputGrid, { fields: macroFields, inputs: section.inputs, onChange, t, textKeys: ['countries', 'indicators', 'startYear', 'endYear'] }));

  const resultSection = h(Section, { title: t('Results') },
    section.error
      ? h(ErrorBox, { message: section.error })
      : section.result
      ? h(MacroResultView, { result: section.result, t })
      : h(EmptyState, null, section.loadingData ? t('Fetching World Bank data…') : t('Run a calculation to see results here.')));

  const catalogTable = section.catalog
    ? h(DataTable, {
      columns: [t('Alias'), t('Code'), t('Name'), t('Unit')],
      rows: section.catalog.map((item) => [item.alias, item.code, item.name, item.unit]),
    })
    : h(EmptyState, null, section.loadingCatalog ? t('Loading…') : t('No data yet.'));
  const catalogBody = h(React.Fragment, null,
    h(ErrorBox, { message: section.catalogError }),
    catalogTable);
  const catalogSection = h(Section, {
    title: t('World Bank indicator catalog'),
    actions: [
      h(Button, { key: 'catalog', small: true, variant: 'ghost', disabled: section.loadingCatalog, onClick: () => { void fetchCatalog(); } },
        section.loadingCatalog ? t('Loading…') : t('Refresh catalog')),
    ],
  }, catalogBody);

  return h('div', { className: 'ba-page' },
    h(PageHeader, { title: t('Macro data'), description: t('World Bank macro indicators with source and retrieval date.') }),
    inputSection,
    resultSection,
    catalogSection);
}

function clearAllResults(store) {
  store.set((state) => ({
    ...state,
    finance: { ...state.finance, result: null, error: null },
    market: { ...state.market, result: null, error: null },
    scorecard: { ...state.scorecard, result: null, error: null },
    dcf: { ...state.dcf, result: null, error: null },
    breakeven: { ...state.breakeven, result: null, error: null },
    unit: { ...state.unit, result: null, error: null },
    macro: { ...state.macro, result: null, error: null },
    report: { ...state.report, error: null, message: null },
  }));
}

function ReportPage({ state, store, t }) {
  const inputs = state.report.inputs;
  const report = buildReportModel(state, t);
  const formatOptions = [
    { value: 'docx', label: t('Word (.docx)') },
    { value: 'pptx', label: t('PowerPoint (.pptx)') },
    { value: 'xlsx', label: t('Excel (.xlsx)') },
    { value: 'markdown', label: t('Markdown') },
    { value: 'json', label: t('JSON') },
  ];
  const download = async () => {
    if (!report) return;
    store.set((current) => ({ ...current, report: { ...current.report, busy: true, error: null, message: null } }));
    try {
      const result = await downloadReport(report, inputs.format, t, inputs.filename);
      store.set((current) => ({
        ...current,
        report: { ...current.report, busy: false, error: null, message: `${t('Report generated. If a system Save dialog appears, confirm the location:')} ${result.filename}` },
      }));
    } catch (error) {
      store.set((current) => ({ ...current, report: { ...current.report, busy: false, error: errorText(error), message: null } }));
    }
  };
  return h('div', { className: 'ba-page' },
    h(PageHeader, { title: t('Report export'), description: t('Export all computed results as Markdown, Word, PowerPoint, Excel or JSON.') }),
    h(Section, {
      title: t('Report export'),
      actions: [
        h(Button, {
          key: 'clear', small: true, variant: 'ghost',
          onClick: () => { if (window.confirm(t('Clear all computed results?'))) clearAllResults(store); },
        }, t('Clear results')),
        h(Button, { key: 'download', small: true, variant: 'primary', disabled: state.report.busy || !report, onClick: () => { void download(); } },
          state.report.busy ? t('Downloading…') : t('Download report')),
      ],
    },
    h('div', { className: 'ba-fields' },
      h(TextField, { label: t('Report title'), value: inputs.title, onChange: (value) => setReportInput(store, 'title', value), placeholder: t('Business analysis workbench') }),
      h(TextField, { label: t('Subtitle'), value: inputs.subtitle, onChange: (value) => setReportInput(store, 'subtitle', value) }),
      h(TextField, { label: t('Author'), value: inputs.author, onChange: (value) => setReportInput(store, 'author', value) }),
      h(TextField, { label: t('Report filename'), value: inputs.filename, onChange: (value) => setReportInput(store, 'filename', value), placeholder: 'business-analysis-report' })),
    h('div', { className: 'ba-fields ba-mt' },
      h(SelectField, { label: t('Format'), value: inputs.format, onChange: (value) => setReportInput(store, 'format', value), options: formatOptions })),
    h('label', { className: 'ba-field ba-mt' },
      h('span', { className: 'ba-field-label' }, t('Executive summary')),
      h('textarea', {
        className: 'ba-input', rows: 3, value: inputs.summary,
        placeholder: t('Generated from the computed modules in the business analysis workbench.'),
        onChange: (event) => setReportInput(store, 'summary', event.target.value),
      })),
    h(ErrorBox, { message: state.report.error }),
    state.report.message ? h('div', { className: 'ba-alert ba-alert-success' }, state.report.message) : null,
    h('div', { className: 'ba-row ba-mt' },
      h('span', { className: 'ba-small ba-muted' }, `${t('Report includes')}: ${computedModuleCount(state)} ${t('modules')}`))),
    h(Section, { title: t('Report preview') },
      report
        ? h('pre', { className: 'ba-pre' }, reportMarkdown(report, t))
        : h(EmptyState, null, t('No computed results yet. Run at least one calculator first.'))));
}

function WorkbenchPage({ ctx, store }) {
  const t = useT(ctx);
  const state = useWorkbenchStore(store);
  const tab = NAV_ITEMS[state.tab] ? state.tab : 'overview';
  let page;
  if (tab === 'finance') page = h(FinancePage, { state, store, t });
  else if (tab === 'market') page = h(MarketPage, { state, store, t });
  else if (tab === 'scorecard') page = h(ScorecardPage, { state, store, t });
  else if (tab === 'dcf') page = h(DcfPage, { state, store, t });
  else if (tab === 'breakeven') page = h(BreakEvenPage, { state, store, t });
  else if (tab === 'unit') page = h(UnitEconomicsPage, { state, store, t });
  else if (tab === 'macro') page = h(MacroPage, { state, store, t });
  else if (tab === 'report') page = h(ReportPage, { state, store, t });
  else page = h(OverviewPage, { state, store, t });

  return h('div', { className: 'ba-root' },
    h('style', null, CSS_TEXT),
    h('header', { className: 'ba-header' },
      h('div', { className: 'ba-brand' }, h(Icon, { name: 'brand', size: 20 })),
      h('div', null,
        h('h1', { className: 'ba-title' }, t('Business analysis workbench')),
        h('div', { className: 'ba-subtitle' }, t('Methods, calculators, macro data and report export'))),
      h('div', { className: 'ba-spacer' }),
      h(Button, { variant: 'ghost', small: true, onClick: () => ctx.layout.selectPanel(null) }, t('Back to chat'))),
    h('div', { className: 'ba-body' },
      h('nav', { className: 'ba-nav', 'aria-label': t('Business analysis workbench') },
        NAV_GROUPS.map((group) => h('div', { className: 'ba-nav-group', key: group.title || 'main' },
          group.title ? h('div', { className: 'ba-nav-group-title' }, t(group.title)) : null,
          group.items.map((id) => {
            const item = NAV_ITEMS[id];
            const active = tab === id;
            return h('button', {
              key: id, type: 'button',
              className: cx('ba-nav-item', active && 'ba-nav-item-active'),
              'aria-current': active ? 'page' : undefined,
              onClick: () => setTab(store, id),
            },
            h('span', { className: 'ba-nav-icon' }, h(Icon, { name: item.icon })),
            h('span', null, t(item.label)),
            hasResultForTab(state, id) ? h('span', { className: 'ba-nav-badge', title: t('Calculated') }) : null);
          })))),
      h('main', { className: 'ba-content' }, page)));
}


/* src/client/25-translate.js */
const TRANSLATE_ROUTE = '/business-analysis-kit/translate';

function isSingleEnglishWord(text) {
  return /^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(text);
}

function normalizeSelectedText(value) {
  let text = String(value ?? '').trim();
  for (let pass = 0; pass < 2; pass += 1) {
    // Inline code and emphasis are presentation syntax, not part of the selected text.
    const unwrapped = text.replace(/^(`+)([\s\S]*?)\1$/, '$2').trim();
    if (unwrapped === text) break;
    text = unwrapped;
  }
  return text;
}

function readTranslationText(readText) {
  const selected = readText();
  if (selected === null) return '';
  let domText = '';
  try {
    domText = window.getSelection()?.toString() ?? '';
  } catch { /* fall back to the slot's selection reader */ }
  return normalizeSelectedText(domText.trim() || selected);
}

function readSelectionAnchor() {
  try {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return null;
    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
  } catch {
    return null;
  }
}

function elementAnchor(element) {
  if (!element || typeof element.getBoundingClientRect !== 'function') return null;
  const rect = element.getBoundingClientRect();
  return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
}

function translateErrorKey(code) {
  if (code === 'TRANSLATION_TEXT_LIMIT' || code === 'SELECTION_TOO_LONG') {
    return 'Selected text is too long. Select a shorter passage.';
  }
  if (code === 'TRANSLATION_TIMEOUT') return 'Translation timed out. Please try again.';
  if (code === 'TRANSLATION_HTTP_ERROR'
    || code === 'TRANSLATION_REQUEST_FAILED'
    || code === 'TRANSLATION_INVALID_RESPONSE'
    || code === 'TRANSLATION_RESPONSE_LIMIT') {
    return 'Translator is unavailable. Please try again later.';
  }
  return 'Translation failed. Please try again.';
}

function createTranslationStore() {
  let state = {
    status: 'idle',
    source: '',
    result: '',
    error: '',
    word: false,
    anchor: null,
    phonetic: '',
  };
  let requestId = 0;
  let controller = null;
  let timer = null;
  const listeners = new Set();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  const set = (patch) => {
    state = { ...state, ...patch };
    emit();
  };
  const cancelPending = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (controller) {
      controller.abort();
      controller = null;
    }
  };
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    clear() {
      cancelPending();
      requestId += 1;
      set({ status: 'idle', source: '', result: '', error: '', word: false, anchor: null, phonetic: '' });
    },
    async start(text, anchor) {
      const source = String(text ?? '').trim();
      if (!source) {
        this.clear();
        return;
      }
      cancelPending();
      requestId += 1;
      const currentRequest = requestId;
      set({
        status: 'loading',
        source,
        result: '',
        error: '',
        word: isSingleEnglishWord(source),
        anchor: anchor || null,
        phonetic: '',
      });
      controller = new AbortController();
      const activeController = controller;
      timer = setTimeout(() => {
        try { activeController.abort(); } catch { /* already completed */ }
        if (requestId === currentRequest && state.status === 'loading') {
          set({ status: 'error', error: 'Translation timed out. Please try again.' });
        }
      }, 15000);
      try {
        const response = await fetch(TRANSLATE_ROUTE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: source }),
          signal: activeController.signal,
        });
        let payload = null;
        try { payload = await response.json(); } catch { /* non-JSON response */ }
        if (requestId !== currentRequest || state.status !== 'loading') return;
        if (!response.ok) {
          const code = payload && typeof payload.error === 'string' ? payload.error : '';
          set({ status: 'error', error: translateErrorKey(code) });
          return;
        }
        const translation = payload && typeof payload.translation === 'string'
          ? payload.translation
          : '';
        if (!translation) {
          set({ status: 'error', error: 'Translation failed. Please try again.' });
          return;
        }
        set({
          status: 'success',
          result: translation,
          error: '',
          phonetic: payload && typeof payload.phonetic === 'string' ? payload.phonetic : '',
        });
      } catch (error) {
        if (requestId !== currentRequest) return;
        if (error && error.name === 'AbortError') return;
        set({ status: 'error', error: 'Translation failed. Please try again.' });
      } finally {
        if (requestId === currentRequest) {
          if (timer !== null) {
            clearTimeout(timer);
            timer = null;
          }
          controller = null;
        }
      }
    },
  };
}

const translationStore = createTranslationStore();

function useTranslationStore() {
  const [state, setState] = useState(() => translationStore.get());
  useEffect(() => {
    const update = () => setState(translationStore.get());
    const unsubscribe = translationStore.subscribe(update);
    update();
    return unsubscribe;
  }, []);
  return state;
}

const TRANSLATE_CSS = `
.ba-translate-action {
  padding: 5px 10px;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-13, 13px/18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  white-space: nowrap;
  cursor: pointer;
}
.ba-translate-action:focus-visible { background: var(--dsw-alias-button-floating-hover); }
@media (hover: hover) {
  .ba-translate-action:hover { background: var(--dsw-alias-button-floating-hover); }
}
.ba-translation-card {
  position: fixed;
  z-index: 2147483000;
  box-sizing: border-box;
  padding: 12px 14px 13px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 12px;
  background: var(--dsw-alias-button-floating-fill, #fff);
  color: var(--dsw-alias-label-primary, #0f1115);
  box-shadow: var(--dsw-elevation-panel, 0 4px 16px rgba(0, 0, 0, .14));
  font: var(--dsw-font-sm-14, 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
  overflow: auto;
  overscroll-behavior: contain;
  user-select: text;
}
.ba-translation-title {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 600;
}
.ba-translation-source {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.ba-translation-phonetic {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-family: "Segoe UI", "Microsoft YaHei", sans-serif;
  font-size: 12.5px;
  line-height: 1.45;
}
.ba-translation-result {
  margin-top: 10px;
  color: var(--dsw-alias-label-primary);
  font-size: 14.5px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.ba-translation-state {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 1.5;
}
.ba-translation-error { color: var(--dsw-alias-state-error-primary); }
.ba-translation-spinner {
  width: 14px;
  height: 14px;
  flex: none;
  border: 2px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-label-primary);
  border-radius: 50%;
  animation: ba-translation-spin .8s linear infinite;
}
@keyframes ba-translation-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .ba-translation-spinner { animation: none; }
}
`;

function TranslateSelectionAction({ ctx, readText, clearSelection, dismiss }) {
  const t = useT(ctx);
  return h(React.Fragment, null,
    h('style', null, TRANSLATE_CSS),
    h('button', {
      type: 'button',
      className: 'ba-translate-action',
      'data-ba-translate-action': 'true',
      onPointerDown: (event) => event.preventDefault(),
      onClick: (event) => {
        const text = readTranslationText(readText);
        if (!text) {
          dismiss();
          return;
        }
        const anchor = readSelectionAnchor() || elementAnchor(event.currentTarget);
        void translationStore.start(text, anchor);
        clearSelection();
        dismiss();
      },
    }, t('Translate')));
}

function translationCardPosition(anchor) {
  const viewportWidth = window.innerWidth || 1024;
  const viewportHeight = window.innerHeight || 768;
  const margin = 8;
  const width = Math.max(200, Math.min(360, viewportWidth - margin * 2));
  const rect = anchor || {
    left: viewportWidth - width - margin,
    right: viewportWidth - margin,
    top: Math.round(viewportHeight / 2),
    bottom: Math.round(viewportHeight / 2),
  };
  const left = Math.min(Math.max(margin, rect.left), Math.max(margin, viewportWidth - width - margin));
  const belowSpace = viewportHeight - (rect.bottom ?? rect.top) - margin * 2;
  const aboveSpace = (rect.top ?? rect.bottom) - margin * 2;
  const placeBelow = belowSpace >= 140 || belowSpace >= aboveSpace;
  if (placeBelow) {
    return {
      left,
      top: (rect.bottom ?? rect.top) + margin,
      width,
      maxHeight: Math.min(420, Math.max(96, belowSpace)),
    };
  }
  return {
    left,
    bottom: viewportHeight - (rect.top ?? rect.bottom) + margin,
    width,
    maxHeight: Math.min(420, Math.max(96, aboveSpace)),
  };
}

function TranslateOverlay({ ctx }) {
  const t = useT(ctx);
  const state = useTranslationStore();

  useEffect(() => {
    if (state.status === 'idle') return undefined;
    const onPointerDown = (event) => {
      if (event.button !== 0) return;
      // A primary click anywhere, including on the result card, dismisses the translation.
      translationStore.clear();
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') translationStore.clear();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [state.status]);

  if (state.status === 'idle') return h('style', null, TRANSLATE_CSS);
  const style = translationCardPosition(state.anchor);
  return h(React.Fragment, null,
    h('style', null, TRANSLATE_CSS),
    h('div', {
      className: 'ba-translation-card',
      style,
      role: 'status',
      'aria-live': 'polite',
      'aria-label': t('Translation'),
      'data-ba-translation': 'true',
      'data-translation-status': state.status,
    },
    h('div', { className: 'ba-translation-title' }, t(state.word ? 'Word meaning' : 'Translation')),
    h('div', { className: 'ba-translation-source', lang: 'en' }, state.source),
    state.phonetic ? h('div', { className: 'ba-translation-phonetic', lang: 'en' }, state.phonetic) : null,
    state.status === 'loading'
      ? h('div', { className: 'ba-translation-state' },
        h('span', { className: 'ba-translation-spinner', 'aria-hidden': true }),
        t('Translating…'))
      : state.status === 'error'
        ? h('div', { className: 'ba-translation-state ba-translation-error', role: 'alert' }, t(state.error))
        : h('div', { className: 'ba-translation-result', lang: 'zh-CN' }, state.result)));
}


/* src/client/30-apply.js */
function FooterEntry({ ctx, wide }) {
  const t = useT(ctx);
  const [active, setActive] = useState(() => {
    try { return ctx.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID; } catch { return false; }
  });
  useEffect(() => {
    let info;
    try { info = ctx.layout.panelInfo; } catch { return undefined; }
    if (!info || typeof info.subscribe !== 'function') return undefined;
    const read = () => setActive(info.getSnapshot().activePanelId === PANEL_ID);
    read();
    return info.subscribe(read);
  }, [ctx]);
  const label = t('Business analysis');
  return h(React.Fragment, null,
    h('style', null, FOOTER_CSS),
    h('button', {
      type: 'button',
      className: cx('ba-footer-entry', wide && 'ba-footer-entry-wide'),
      title: label,
      'aria-label': label,
      'aria-pressed': active,
      onClick: () => ctx.layout.selectPanel(active ? null : PANEL_ID),
    },
    h('span', { className: 'ba-footer-icon', 'aria-hidden': true }, h(Icon, { name: 'brand', size: 16 })),
    wide ? h('span', { className: 'ba-footer-entry-label' }, label) : null));
}

return {
  inject: ['slots', 'locale', 'layout'],
  apply(ctx) {
    ctx.locale.register(NS, 'zh', ZH_STRINGS);
    ctx.locale.register(NS, 'en', EN_STRINGS);
    const store = createWorkbenchStore();

    ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
      name: 'sidebar.footer.action',
      id: `${PANEL_ID}-entry`,
      order: 7,
    }, (props) => h(FooterEntry, { ctx, wide: Boolean(props && props.wide) })));

    ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main',
      key: PANEL_ID,
    }, () => h(WorkbenchPage, { ctx, store })));

    ctx.slots.inject('conversation.chat.selection-actions', () => ctx.slots.register({
      name: 'conversation.chat.selection-actions',
      id: 'business-analysis-translate',
      order: 10,
    }, (props) => h(TranslateSelectionAction, {
      ctx,
      readText: props.readText,
      clearSelection: props.clearSelection,
      dismiss: props.dismiss,
    })));

    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay',
      id: 'business-analysis-translate-overlay',
      order: 20,
    }, () => h(TranslateOverlay, { ctx })));
  },
};

  },
});
