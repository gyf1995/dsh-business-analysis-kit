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
