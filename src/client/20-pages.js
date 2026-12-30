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
