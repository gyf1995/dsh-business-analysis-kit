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
export function computeFinancialRatios(input = {}) {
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
