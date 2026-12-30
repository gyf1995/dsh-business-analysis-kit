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
