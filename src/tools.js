import { computeFinancialRatios } from './calc/finance.js';
import { computeMarketSize } from './calc/market.js';
import { computeScorecard } from './calc/scorecard.js';
import {
  renderFinancialRatios,
  renderMarketSize,
  renderScorecard,
} from './format.js';
import { createExtendedTools } from './tools-extended.js';

const number = (description) => ({ type: 'number', description });
const string = (description) => ({ type: 'string', description });

const FINANCE_PARAMETERS = {
  type: 'object',
  properties: {
    currency: string('Optional currency code label shared by all amounts, for example CNY or USD; ratios are unitless.'),
    period: string('Reporting period, for example FY2025 or 2025-Q3.'),
    currentAssets: number('Current assets at period end.'),
    inventory: number('Inventory at period end.'),
    cash: number('Cash and cash equivalents at period end.'),
    accountsReceivable: number('Accounts receivable at period end.'),
    currentLiabilities: number('Current liabilities at period end.'),
    totalAssets: number('Total assets at period end.'),
    totalLiabilities: number('Total liabilities at period end.'),
    totalEquity: number('Total equity at period end.'),
    revenue: number('Revenue for the period.'),
    cogs: number('Cost of goods sold for the period.'),
    operatingIncome: number('Operating income for the period; also used as an EBIT proxy when ebit is omitted.'),
    ebit: number('Earnings before interest and taxes for the period; overrides operatingIncome for interest coverage.'),
    interestExpense: number('Interest expense for the period.'),
    netIncome: number('Net income for the period.'),
    averageInventory: number('Average inventory for the period; falls back to inventory.'),
    averageAccountsReceivable: number('Average accounts receivable for the period; falls back to accountsReceivable.'),
    averageTotalAssets: number('Average total assets for the period; falls back to totalAssets.'),
    averageTotalEquity: number('Average total equity for the period; falls back to totalEquity.'),
    priorRevenue: number('Prior-period revenue, used for revenue growth.'),
    priorNetIncome: number('Prior-period net income (must be positive), used for net income growth.'),
  },
  additionalProperties: false,
};

const FINANCE_OUTPUT = {
  type: 'object',
  properties: {
    currency: { type: 'string' },
    period: { type: 'string' },
    metrics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          value: { type: 'number' },
          unit: { type: 'string' },
          formula: { type: 'string' },
        },
        required: ['key', 'label', 'value', 'unit', 'formula'],
      },
    },
    warnings: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['metrics', 'warnings', 'notes'],
};

const MARKET_PARAMETERS = {
  type: 'object',
  properties: {
    currency: string('Required currency code for all market values, for example CNY or USD.'),
    tam: number('Total addressable market value in whole currency units (for example pass 500000000 for CNY 5 亿, not 5 or 500). Provide either tam or all three component fields.'),
    totalCustomers: number('Total potential customers in the market; non-negative.'),
    penetrationRate: number('Fraction of potential customers who buy, from 0 to 1 (0.1 means 10%).'),
    annualSpendPerCustomer: number('Average annual spend per buying customer in whole currency units (for example 1200 for CNY 1,200, not thousands or millions); non-negative.'),
    serviceableShare: number('SAM as a fraction of TAM, from 0 to 1; defaults to 1.'),
    obtainableShare: number('SOM as a fraction of SAM, from 0 to 1; defaults to 1.'),
    annualGrowthRate: number('Optional annual growth rate as a decimal, for example 0.08 for 8%; requires years.'),
    years: { type: 'integer', description: 'Optional forecast horizon in years, 1 to 20; requires annualGrowthRate.' },
  },
  required: ['currency'],
  additionalProperties: false,
};

const MARKET_OUTPUT = {
  type: 'object',
  properties: {
    currency: { type: 'string' },
    tam: { type: 'number' },
    sam: { type: 'number' },
    som: { type: 'number' },
    serviceableShare: { type: 'number' },
    obtainableShare: { type: 'number' },
    derivation: { type: 'string' },
    forecast: {
      type: 'object',
      properties: {
        years: { type: 'integer' },
        annualGrowthRate: { type: 'number' },
        tam: { type: 'number' },
        sam: { type: 'number' },
        som: { type: 'number' },
      },
      required: ['years', 'annualGrowthRate', 'tam', 'sam', 'som'],
    },
    assumptions: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['currency', 'tam', 'sam', 'som', 'serviceableShare', 'obtainableShare', 'derivation', 'assumptions', 'notes'],
};

const SCORECARD_PARAMETERS = {
  type: 'object',
  properties: {
    dimensions: {
      type: 'array',
      description: 'Dimensions to score; at least one and at most 30.',
      items: {
        type: 'object',
        properties: {
          name: string('Dimension name.'),
          weight: number('Relative weight; finite and greater than 0. Weights are normalized.'),
          score: number('Score on a 0 to 100 scale.'),
          note: string('Optional short note.'),
        },
        required: ['name', 'weight', 'score'],
        additionalProperties: false,
      },
    },
  },
  required: ['dimensions'],
  additionalProperties: false,
};

const SCORECARD_OUTPUT = {
  type: 'object',
  properties: {
    totalScore: { type: 'number' },
    rating: { type: 'string' },
    dimensions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          weight: { type: 'number' },
          normalizedWeight: { type: 'number' },
          score: { type: 'number' },
          weightedScore: { type: 'number' },
          note: { type: 'string' },
        },
        required: ['name', 'weight', 'normalizedWeight', 'score', 'weightedScore'],
      },
    },
    strongest: {
      type: 'object',
      properties: { name: { type: 'string' }, score: { type: 'number' } },
      required: ['name', 'score'],
    },
    weakest: {
      type: 'object',
      properties: { name: { type: 'string' }, score: { type: 'number' } },
      required: ['name', 'score'],
    },
    warnings: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['totalScore', 'rating', 'dimensions', 'strongest', 'weakest', 'warnings', 'notes'],
};

function assertObjectArguments(args) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('Tool arguments must be an object.');
  }
  return args;
}

function createBaseTools() {
  return [
    {
      name: 'business_financial_ratios',
      description: 'Compute financial ratios (liquidity, leverage, profitability, efficiency, growth) from supplied financial-statement values. Use for financial health or due-diligence analysis. This tool does not fetch data. All amounts must share one currency and period. Provide only available fields; metrics with missing inputs are omitted.',
      parameters: FINANCE_PARAMETERS,
      output: {
        schema: FINANCE_OUTPUT,
        render: (_args, value) => [{ type: 'text', text: renderFinancialRatios(value) }],
      },
      isConcurrencySafe: () => true,
      host: 'independent',
      async execute(args) {
        return computeFinancialRatios(assertObjectArguments(args));
      },
    },
    {
      name: 'business_market_size',
      description: 'Estimate TAM, SAM and SOM with a top-down market-sizing model. Provide either tam or all of totalCustomers, penetrationRate and annualSpendPerCustomer. Shares use 0-1 decimals. Optionally forecast with annualGrowthRate and years. State assumptions when using the result.',
      parameters: MARKET_PARAMETERS,
      output: {
        schema: MARKET_OUTPUT,
        render: (_args, value) => [{ type: 'text', text: renderMarketSize(value) }],
      },
      isConcurrencySafe: () => true,
      host: 'independent',
      async execute(args) {
        return computeMarketSize(assertObjectArguments(args));
      },
    },
    {
      name: 'business_scorecard',
      description: 'Compute a normalized weighted scorecard from 0-100 dimension scores. Provide dimensions with name, weight and score. Returns the weighted total, rating, and strongest and weakest dimensions. Weights and scores are analyst judgments.',
      parameters: SCORECARD_PARAMETERS,
      output: {
        schema: SCORECARD_OUTPUT,
        render: (_args, value) => [{ type: 'text', text: renderScorecard(value) }],
      },
      isConcurrencySafe: () => true,
      host: 'independent',
      async execute(args) {
        return computeScorecard(assertObjectArguments(args));
      },
    },
  ];
}

export function createTools(ctx) {
  return [...createBaseTools(), ...createExtendedTools(ctx)];
}
