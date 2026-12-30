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

export function renderFinancialRatios(result) {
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

export function renderMarketSize(result) {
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

export function renderScorecard(result) {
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

export function renderDcf(result) {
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

export function renderBreakEven(result) {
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

export function renderUnitEconomics(result) {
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
