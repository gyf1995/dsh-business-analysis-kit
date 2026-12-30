import { computeDcf } from './calc/dcf.js';
import { computeBreakEven } from './calc/breakeven.js';
import { computeUnitEconomics } from './calc/unit-economics.js';
import {
  fetchWorldBankData,
  getWorldBankCatalog,
  renderMacroCatalog,
  renderMacroData,
  WORLD_BANK_SOURCE,
  WORLD_BANK_SOURCE_URL,
} from './connectors/worldbank.js';
import {
  buildReportMarkdown,
  generateReport,
  reportFilename,
  reportFileMeta,
  sanitizeReportBaseName,
} from './report/export.js';
import {
  renderBreakEven,
  renderDcf,
  renderUnitEconomics,
} from './format.js';

const num = (description) => ({ type: 'number', description });
const str = (description) => ({ type: 'string', description });
const strArray = (description) => ({ type: 'array', items: { type: 'string' }, description });

function assertArgsObject(args) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('Tool arguments must be an object.');
  }
  return args;
}

const DCF_PARAMETERS = {
  type: 'object',
  properties: {
    currency: str('Optional currency code for all amounts, for example CNY or USD.'),
    baseFreeCashFlow: num('Base-year free cash flow to the firm in whole currency units; must be greater than 0.'),
    discountRate: num('Discount rate (WACC) as a decimal, for example 0.1 for 10%; must be greater than terminalGrowthRate.'),
    growthRate: num('Annual FCF growth rate during the explicit forecast period as a decimal, for example 0.08 for 8%.'),
    terminalGrowthRate: num('Perpetual growth rate after the explicit period as a decimal, for example 0.02 for 2%; must be less than discountRate.'),
    years: { type: 'integer', description: 'Explicit forecast period in years, 1 to 30.' },
    netDebt: num('Optional net debt (debt minus cash); defaults to 0.'),
    sharesOutstanding: num('Optional shares outstanding; when provided, value per share is computed.'),
  },
  required: ['baseFreeCashFlow', 'discountRate', 'growthRate', 'terminalGrowthRate', 'years'],
  additionalProperties: false,
};

const DCF_OUTPUT = {
  type: 'object',
  properties: {
    currency: { type: 'string' },
    projections: { type: 'array', items: { type: 'object' } },
    pvExplicit: { type: 'number' },
    terminalValue: { type: 'number' },
    pvTerminal: { type: 'number' },
    enterpriseValue: { type: 'number' },
    equityValue: { type: 'number' },
    valuePerShare: { type: 'number' },
    sensitivity: { type: 'object' },
    warnings: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
  },
};

const BREAKEVEN_PARAMETERS = {
  type: 'object',
  properties: {
    currency: str('Optional currency code for amounts, for example CNY or USD.'),
    pricePerUnit: num('Selling price per unit; must be greater than variableCostPerUnit.'),
    variableCostPerUnit: num('Variable cost per unit; non-negative and less than pricePerUnit.'),
    fixedCosts: num('Total fixed costs for the period; non-negative.'),
    targetProfit: num('Optional target profit; defaults to 0.'),
    expectedUnits: num('Optional expected sales volume, used for expected profit and margin of safety.'),
  },
  required: ['pricePerUnit', 'variableCostPerUnit', 'fixedCosts'],
  additionalProperties: false,
};

const BREAKEVEN_OUTPUT = {
  type: 'object',
  properties: {
    currency: { type: 'string' },
    contributionMarginPerUnit: { type: 'number' },
    contributionMarginRatio: { type: 'number' },
    breakEvenUnits: { type: 'number' },
    breakEvenUnitsRoundedUp: { type: 'integer' },
    breakEvenRevenue: { type: 'number' },
    targetUnits: { type: 'number' },
    targetUnitsRoundedUp: { type: 'integer' },
    targetRevenue: { type: 'number' },
    expectedProfit: { type: 'number' },
    marginOfSafetyRatio: { type: 'number' },
    warnings: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
  },
};

const UNIT_ECONOMICS_PARAMETERS = {
  type: 'object',
  properties: {
    currency: str('Optional currency code for amounts, for example CNY or USD.'),
    cac: num('Customer acquisition cost per customer; must be greater than 0.'),
    arpuMonthly: num('Average monthly revenue per user; must be greater than 0.'),
    grossMargin: num('Gross margin as a decimal from 0 to 1 (0.8 means 80%).'),
    monthlyChurnRate: num('Monthly churn rate as a decimal greater than 0 and less than 1 (0.03 means 3%).'),
  },
  required: ['cac', 'arpuMonthly', 'grossMargin', 'monthlyChurnRate'],
  additionalProperties: false,
};

const UNIT_ECONOMICS_OUTPUT = {
  type: 'object',
  properties: {
    currency: { type: 'string' },
    monthlyGrossProfitPerCustomer: { type: 'number' },
    averageCustomerLifetimeMonths: { type: 'number' },
    ltv: { type: 'number' },
    ltvToCac: { type: 'number' },
    cacPaybackMonths: { oneOf: [{ type: 'number' }, { type: 'null' }] },
    warnings: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
  },
};

const MACRO_PARAMETERS = {
  type: 'object',
  properties: {
    mode: { type: 'string', enum: ['data', 'catalog'], description: 'Use "data" to fetch observations; use "catalog" to list common indicator aliases and codes.' },
    countries: {
      type: 'array',
      items: { type: 'string' },
      description: 'One to five ISO3 codes such as CHN, USA, DEU, or aggregates such as WLD. Required in data mode.',
    },
    indicators: {
      type: 'array',
      items: { type: 'string' },
      description: 'One to five World Bank indicator codes or aliases such as gdp_growth, gdp_current_usd, gdp_per_capita, population, inflation, unemployment, exports_pct_gdp, fdi_net_inflows_pct_gdp, rd_expenditure_pct_gdp, internet_users_pct. Required in data mode.',
    },
    startYear: { type: 'integer', description: 'Optional first year; defaults to ten years before endYear.' },
    endYear: { type: 'integer', description: 'Optional last year; defaults to the previous calendar year.' },
  },
  additionalProperties: false,
};

const MACRO_OUTPUT = {
  type: 'object',
  properties: {
    source: { type: 'string' },
    sourceUrl: { type: 'string' },
    retrievedAt: { type: 'string' },
    query: { type: 'object' },
    series: { type: 'array', items: { type: 'object' } },
    warnings: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
    catalog: { type: 'array', items: { type: 'object' } },
  },
};

const TABLE_SCHEMA = {
  type: 'object',
  properties: {
    columns: { type: 'array', items: { type: 'string' }, description: 'Column headings.' },
    rows: {
      type: 'array',
      description: 'Rows of cells; every row must have the same number of cells as columns.',
      items: {
        type: 'array',
        items: { oneOf: [{ type: 'string' }, { type: 'number' }] },
      },
    },
  },
  required: ['columns', 'rows'],
  additionalProperties: false,
};

const SECTION_SCHEMA = {
  type: 'object',
  properties: {
    heading: str('Section heading.'),
    paragraphs: strArray('Paragraph text; one string per paragraph.'),
    bullets: strArray('Bullet points.'),
    table: TABLE_SCHEMA,
    note: str('Optional short note rendered under the section.'),
  },
  required: ['heading'],
  additionalProperties: false,
};

const REPORT_PARAMETERS = {
  type: 'object',
  properties: {
    title: str('Report title.'),
    subtitle: str('Optional subtitle.'),
    author: str('Optional author or organization.'),
    summary: str('Optional executive summary.'),
    sections: { type: 'array', items: SECTION_SCHEMA, description: 'Ordered report sections.' },
    assumptions: strArray('Optional assumptions and methodology notes.'),
    sources: strArray('Optional data sources.'),
    disclaimer: str('Optional disclaimer.'),
    format: {
      type: 'string',
      enum: ['markdown', 'json', 'docx', 'pptx', 'xlsx'],
      description: 'Output file format; defaults to markdown.',
    },
    filename: str('Optional base filename without extension; saved in the current session workspace root.'),
    overwrite: { type: 'boolean', description: 'Whether an existing file with the same name may be replaced; defaults to false.' },
  },
  required: ['title', 'sections'],
  additionalProperties: false,
};

const REPORT_OUTPUT = {
  type: 'object',
  properties: {
    saved: { type: 'boolean' },
    format: { type: 'string' },
    filename: { type: 'string' },
    path: { type: 'string' },
    bytes: { type: 'number' },
    operation: { type: 'string' },
    generatedAt: { type: 'string' },
  },
  required: ['saved', 'format', 'filename', 'path', 'bytes', 'operation', 'generatedAt'],
};

async function saveReportFile(ctx, args, exec) {
  const reportArgs = assertArgsObject(args);
  if (!exec || !exec.agent) {
    throw new Error('Report export requires a live session/agent context.');
  }
  const fs = ctx.get('fs');
  const workingDirectory = ctx.get('workingDirectory');
  const sandboxPolicy = ctx.get('sandboxPolicy');
  if (!fs || !workingDirectory) {
    throw new Error('Report export requires the DSH fs and workingDirectory services.');
  }
  const format = reportArgs.format ?? 'markdown';
  const generated = await generateReport(reportArgs, format);
  const directory = await workingDirectory.ensure(exec.agent, exec.signal);
  const filename = reportArgs.filename
    ? `${sanitizeReportBaseName(reportArgs.filename, 'business-analysis-report')}.${generated.extension}`
    : reportFilename(format, reportArgs.title);
  const target = await fs.resolve(filename, { cwd: directory, signal: exec.signal });
  const existing = await fs.stat(target, exec.signal);
  let expected;
  if (existing) {
    if (!reportArgs.overwrite) {
      throw new Error(`File "${filename}" already exists in the workspace. Pass overwrite: true or choose another filename.`);
    }
    expected = { kind: 'replaceIfVersion', version: existing.version };
  } else {
    expected = { kind: 'createIfAbsent' };
  }
  let policy;
  if (sandboxPolicy) {
    policy = sandboxPolicy.resolve({ session: exec.agent.session, parent: exec.token });
  }
  const outcome = await fs.writeBytes(target, generated.bytes, expected, exec.signal, policy);
  return {
    saved: true,
    format,
    filename,
    path: target.displayPath || filename,
    bytes: generated.bytes.length,
    operation: outcome.operation,
    generatedAt: generated.report.generatedAt,
  };
}

export function createExtendedTools(ctx) {
  return [
    {
      name: 'business_dcf_valuation',
      description: 'Compute a discounted cash flow (DCF) valuation from a base free cash flow, explicit-period growth, discount rate, terminal growth rate and forecast years. Returns enterprise value, equity value, optional value per share, projected FCF table and a two-variable sensitivity grid. This tool does not fetch or validate real company data.',
      parameters: DCF_PARAMETERS,
      output: {
        schema: DCF_OUTPUT,
        render: (_args, value) => [{ type: 'text', text: renderDcf(value) }],
      },
      isConcurrencySafe: () => true,
      host: 'independent',
      async execute(args) {
        return computeDcf(assertArgsObject(args));
      },
    },
    {
      name: 'business_break_even',
      description: 'Compute unit break-even volume, break-even revenue, target-profit volume and optional margin of safety from price, variable cost and fixed costs. Use for pricing, product launch and cost-structure decisions. This tool does not fetch data.',
      parameters: BREAKEVEN_PARAMETERS,
      output: {
        schema: BREAKEVEN_OUTPUT,
        render: (_args, value) => [{ type: 'text', text: renderBreakEven(value) }],
      },
      isConcurrencySafe: () => true,
      host: 'independent',
      async execute(args) {
        return computeBreakEven(assertArgsObject(args));
      },
    },
    {
      name: 'business_unit_economics',
      description: 'Compute subscription unit economics from CAC, monthly ARPU, gross margin and monthly churn: LTV, LTV/CAC, CAC payback months and average customer lifetime. Assumes constant ARPU, margin and churn. This tool does not fetch data.',
      parameters: UNIT_ECONOMICS_PARAMETERS,
      output: {
        schema: UNIT_ECONOMICS_OUTPUT,
        render: (_args, value) => [{ type: 'text', text: renderUnitEconomics(value) }],
      },
      isConcurrencySafe: () => true,
      host: 'independent',
      async execute(args) {
        return computeUnitEconomics(assertArgsObject(args));
      },
    },
    {
      name: 'business_macro_data',
      description: 'Fetch macro and development indicators from the free World Bank Open Data API (no API key). Use mode "catalog" to list common indicator aliases and codes. In data mode provide 1-5 countries (ISO3 codes such as CHN, USA, WLD) and 1-5 indicators (aliases such as gdp_growth, gdp_current_usd, gdp_per_capita, population, inflation, unemployment, exports_pct_gdp, fdi_net_inflows_pct_gdp, rd_expenditure_pct_gdp, internet_users_pct, or raw World Bank codes), plus optional years. Always cite the source, indicator codes and retrieval date.',
      parameters: MACRO_PARAMETERS,
      output: {
        schema: MACRO_OUTPUT,
        render: (args, value) => [{
          type: 'text',
          text: args.mode === 'catalog' ? renderMacroCatalog(value) : renderMacroData(value),
        }],
      },
      isConcurrencySafe: () => true,
      host: 'independent',
      async execute(args, exec) {
        const input = assertArgsObject(args);
        if (input.mode === 'catalog') {
          return {
            source: WORLD_BANK_SOURCE,
            sourceUrl: WORLD_BANK_SOURCE_URL,
            retrievedAt: new Date().toISOString(),
            catalog: getWorldBankCatalog(),
          };
        }
        if (!input.countries || !input.indicators) {
          throw new Error('countries and indicators are required in data mode. Use mode "catalog" to list common indicators.');
        }
        return fetchWorldBankData(input, { signal: exec?.signal });
      },
    },
    {
      name: 'business_report',
      description: 'Export a structured business-analysis report to the current session workspace as Markdown, JSON, Word (.docx), PowerPoint (.pptx) or Excel (.xlsx). Provide a title and ordered sections with paragraphs, bullets and optional tables; add summary, assumptions, sources and disclaimer where relevant. The file is written into the session workspace root (existing filename requires overwrite: true). Use this for one-click report delivery; for Markdown/JSON it also returns a saved file, not just text.',
      parameters: REPORT_PARAMETERS,
      output: {
        schema: REPORT_OUTPUT,
        render: (_args, value) => [{
          type: 'text',
          text: `报告已导出（Report exported）：\`${value.path}\`\n- 格式 Format: ${value.format}\n- 大小 Size: ${value.bytes} bytes\n- 保存方式 Operation: ${value.operation}`,
        }],
      },
      isConcurrencySafe: () => false,
      host: 'independent',
      async execute(args, exec) {
        return saveReportFile(ctx, args, exec);
      },
    },
  ];
}

export const extendedInternals = {
  buildReportMarkdown,
  reportFileMeta,
};
