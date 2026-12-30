import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import vm from 'node:vm';
import { apply } from '../index.js';
import { computeFinancialRatios } from '../src/calc/finance.js';
import { computeMarketSize } from '../src/calc/market.js';
import { computeScorecard } from '../src/calc/scorecard.js';
import { computeDcf } from '../src/calc/dcf.js';
import { computeBreakEven } from '../src/calc/breakeven.js';
import { computeUnitEconomics } from '../src/calc/unit-economics.js';
import {
  buildReportMarkdown,
  generateReport,
  normalizeReport,
  reportFilename,
  sanitizeReportBaseName,
} from '../src/report/export.js';
import { translateSelection } from '../src/translate.js';
import {
  WORLD_BANK_CATALOG,
  parseCountries,
  parseWorldBankIndicators,
  parseWorldBankYears,
  resolveWorldBankIndicator,
  worldBankInternals,
} from '../src/connectors/worldbank.js';

function assertClose(actual, expected, epsilon = 1e-9) {
  const tolerance = epsilon * Math.max(1, Math.abs(expected));
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);
}

function metric(result, key) {
  return result.metrics.find((item) => item.key === key);
}

// Financial ratios
const finance = computeFinancialRatios({
  currency: 'CNY',
  period: 'FY2025',
  currentAssets: 600,
  inventory: 200,
  cash: 100,
  accountsReceivable: 150,
  currentLiabilities: 300,
  totalAssets: 1000,
  totalLiabilities: 400,
  totalEquity: 600,
  revenue: 1200,
  cogs: 720,
  operatingIncome: 180,
  interestExpense: 20,
  netIncome: 120,
  averageInventory: 180,
  averageAccountsReceivable: 160,
  averageTotalAssets: 950,
  averageTotalEquity: 580,
  priorRevenue: 1000,
  priorNetIncome: 100,
});
assert.equal(metric(finance, 'currentRatio').value, 2);
assertClose(metric(finance, 'quickRatio').value, 400 / 300);
assertClose(metric(finance, 'grossMargin').value, 40);
assertClose(metric(finance, 'netMargin').value, 10);
assertClose(metric(finance, 'roa').value, (120 / 950) * 100);
assertClose(metric(finance, 'roe').value, (120 / 580) * 100);
assertClose(metric(finance, 'inventoryTurnover').value, 720 / 180);
assertClose(metric(finance, 'inventoryDays').value, 365 / (720 / 180));
assertClose(metric(finance, 'receivablesTurnover').value, 1200 / 160);
assertClose(metric(finance, 'revenueGrowth').value, 20);
assertClose(metric(finance, 'netIncomeGrowth').value, 20);
assert.equal(finance.currency, 'CNY');
assert.equal(finance.period, 'FY2025');
assert.throws(() => computeFinancialRatios({}), /No financial ratio/);
assert.throws(() => computeFinancialRatios({ currentAssets: '600', currentLiabilities: 300 }), /finite number/);
assert.throws(() => computeFinancialRatios({ currentAssets: 100, currentLiabilities: 0 }), /No financial ratio/);

// Market size
const market = computeMarketSize({
  currency: 'CNY',
  totalCustomers: 10_000_000,
  penetrationRate: 0.1,
  annualSpendPerCustomer: 100,
  serviceableShare: 0.6,
  obtainableShare: 0.1,
  annualGrowthRate: 0.1,
  years: 2,
});
assert.equal(market.tam, 100_000_000);
assert.equal(market.sam, 60_000_000);
assert.equal(market.som, 6_000_000);
assertClose(market.forecast.tam, 121_000_000);
assertClose(market.forecast.sam, 72_600_000);
assertClose(market.forecast.som, 7_260_000);
assert.throws(() => computeMarketSize({}), /currency/);
assert.throws(() => computeMarketSize({ currency: 'CNY' }), /Provide either/);
assert.throws(() => computeMarketSize({ currency: 'CNY', tam: 100, serviceableShare: 2 }), /between 0 and 1/);
assert.throws(() => computeMarketSize({ currency: 'CNY', tam: 100, annualGrowthRate: 0.1 }), /Provide both/);
assert.throws(() => computeMarketSize({ currency: 'CNY', tam: 100, totalCustomers: 10 }), /not both/);
assert.match(market.assumptions.join(' '), /serviceableShare/);
assert.match(market.notes.join(' '), /整单位/);

// Scorecard
const scorecard = computeScorecard({
  dimensions: [
    { name: 'Market', weight: 2, score: 80 },
    { name: 'Execution', weight: 1, score: 50 },
  ],
});
assertClose(scorecard.totalScore, 70);
assert.equal(scorecard.rating, 'Good');
assert.equal(scorecard.strongest.name, 'Market');
assert.equal(scorecard.weakest.name, 'Execution');
assert.throws(() => computeScorecard({ dimensions: [] }), /non-empty/);
assert.throws(() => computeScorecard({ dimensions: [{ name: 'A', weight: 1, score: 101 }] }), /between 0 and 100/);
const scorecardWithNote = computeScorecard({ dimensions: [{ name: 'A', weight: 1, score: 80, note: 'strong pipeline' }] });
assert.equal(scorecardWithNote.dimensions[0].note, 'strong pipeline');
assert.match(scorecardWithNote.warnings.join(' '), /仅提供了一个维度/);

// DCF
const dcf = computeDcf({
  baseFreeCashFlow: 100,
  discountRate: 0.1,
  growthRate: 0.08,
  terminalGrowthRate: 0.02,
  years: 5,
  netDebt: 200,
  sharesOutstanding: 100,
});
assert.equal(dcf.projections.length, 5);
assertClose(dcf.projections[0].fcf, 108);
assertClose(dcf.enterpriseValue, dcf.pvExplicit + dcf.pvTerminal);
assertClose(dcf.equityValue, dcf.enterpriseValue - 200);
assertClose(dcf.valuePerShare, dcf.equityValue / 100);
assert.equal(dcf.sensitivity.enterpriseValues.length, 5);
assert.equal(dcf.sensitivity.terminalGrowthRates.length, 5);
assertClose(dcf.sensitivity.enterpriseValues[2][2], dcf.enterpriseValue);
assert.throws(() => computeDcf({
  baseFreeCashFlow: 100,
  discountRate: 0.02,
  growthRate: 0.01,
  terminalGrowthRate: 0.03,
  years: 5,
}), /greater than/);
assert.throws(() => computeDcf({
  baseFreeCashFlow: 0,
  discountRate: 0.1,
  growthRate: 0.05,
  terminalGrowthRate: 0.02,
  years: 5,
}), /greater than 0/);

// Break-even
const breakeven = computeBreakEven({
  currency: 'CNY',
  pricePerUnit: 50,
  variableCostPerUnit: 20,
  fixedCosts: 300000,
  targetProfit: 100000,
  expectedUnits: 20000,
});
assertClose(breakeven.contributionMarginPerUnit, 30);
assertClose(breakeven.contributionMarginRatio, 0.6);
assertClose(breakeven.breakEvenUnits, 10000);
assertClose(breakeven.breakEvenRevenue, 500000);
assertClose(breakeven.targetUnits, 13333.333333333334);
assertClose(breakeven.expectedProfit, 300000);
assertClose(breakeven.marginOfSafetyRatio, 0.5);
assert.throws(() => computeBreakEven({ pricePerUnit: 20, variableCostPerUnit: 20, fixedCosts: 100 }), /must be greater/);
assert.throws(() => computeBreakEven({ pricePerUnit: 50, variableCostPerUnit: 20, fixedCosts: -1 }), /greater than or equal to 0/);

// Unit economics
const unit = computeUnitEconomics({ cac: 500, arpuMonthly: 100, grossMargin: 0.8, monthlyChurnRate: 0.03 });
assertClose(unit.monthlyGrossProfitPerCustomer, 80);
assertClose(unit.averageCustomerLifetimeMonths, 1 / 0.03);
assertClose(unit.ltv, 80 / 0.03);
assertClose(unit.ltvToCac, (80 / 0.03) / 500);
assertClose(unit.cacPaybackMonths, 6.25);
assert.throws(() => computeUnitEconomics({ cac: 500, arpuMonthly: 100, grossMargin: 0.8, monthlyChurnRate: 0 }), /greater than 0/);

// Report export
const sampleReport = {
  title: 'Example report',
  subtitle: 'Test subtitle',
  summary: 'Executive summary for the test.',
  sections: [
    {
      heading: 'Financial ratios',
      paragraphs: ['A short paragraph.'],
      table: { columns: ['Metric', 'Value'], rows: [['Current ratio', '2.00'], ['Net margin', '10.00%']] },
      note: 'Example note.',
    },
    { heading: 'Recommendations', bullets: ['First action', 'Second action'] },
  ],
  assumptions: ['Test assumption'],
  sources: ['Test source'],
  disclaimer: 'Test disclaimer',
};
const normalized = normalizeReport(sampleReport);
assert.equal(normalized.title, 'Example report');
assert.equal(normalized.sections.length, 2);
assert.match(buildReportMarkdown(sampleReport), /# Example report/);
assert.match(buildReportMarkdown(sampleReport), /\| Current ratio \| 2\.00 \|/);
assert.throws(() => normalizeReport({ title: 'x', sections: [] }), /non-empty/);
assert.throws(() => normalizeReport({
  title: 'x',
  sections: [{ heading: 'h', table: { columns: ['a', 'b'], rows: [['only one']] } }],
}), /exactly 2 cells/);
assert.match(sanitizeReportBaseName('bad/name: test.docx'), /bad name test/);
assert.match(reportFilename('docx', 'My Report'), /\.docx$/);
for (const format of ['markdown', 'json', 'docx', 'pptx', 'xlsx']) {
  const generated = await generateReport(sampleReport, format);
  assert.ok(generated.bytes.length > 0, `${format} output is empty`);
  if (format === 'docx' || format === 'pptx' || format === 'xlsx') {
    assert.equal(generated.bytes.subarray(0, 2).toString('hex'), '504b', `${format} is not a ZIP container`);
  }
  if (format === 'json') {
    assert.equal(JSON.parse(generated.bytes.toString('utf8')).title, 'Example report');
  }
  if (format === 'markdown') {
    assert.match(generated.bytes.toString('utf8'), /^# Example report/);
  }
}

// World Bank connector helpers (offline checks)
assert.ok(WORLD_BANK_CATALOG.length >= 10);
assert.equal(resolveWorldBankIndicator('gdp_growth').code, 'NY.GDP.MKTP.KD.ZG');
assert.equal(resolveWorldBankIndicator('NY.GDP.MKTP.CD').code, 'NY.GDP.MKTP.CD');
assert.deepEqual(parseCountries('CHN,USA, wld'), ['CHN', 'USA', 'WLD']);
assert.throws(() => parseCountries('CHN,USA,DEU,FRA,GBR,IND'), /At most/);
assert.equal(parseWorldBankIndicators('gdp_growth, population').length, 2);
assert.deepEqual(parseWorldBankYears(2020, 2023), { startYear: 2020, endYear: 2023 });
assert.throws(() => parseWorldBankYears(2023, 2020), /startYear/);
assert.equal(
  worldBankInternals.formatWorldBankMessage([{ id: '120', key: 'Invalid value', value: 'The provided parameter value is not valid' }]),
  'Invalid value: The provided parameter value is not valid',
);

// Plugin wiring with a minimal fake context
const registered = { tools: new Map(), skills: new Map(), services: new Map(), routes: [] };
const ctx = {
  tools: {
    register(tool) {
      registered.tools.set(tool.name, tool);
      return () => registered.tools.delete(tool.name);
    },
  },
  skills: {
    register(skill) {
      registered.skills.set(skill.name, skill);
      return () => registered.skills.delete(skill.name);
    },
  },
  provide(name, value) {
    registered.services.set(name, value);
    return () => registered.services.delete(name);
  },
  inject(services, callback) {
    if (services.includes('webServer')) {
      callback({
        effect(fn) { fn(); },
        webServer: {
          register(route) {
            registered.routes.push(route);
            return () => {};
          },
        },
      });
    }
  },
};
apply(ctx);
assert.equal(registered.tools.size, 8);
assert.ok(registered.tools.has('business_financial_ratios'));
assert.ok(registered.tools.has('business_market_size'));
assert.ok(registered.tools.has('business_scorecard'));
assert.ok(registered.tools.has('business_dcf_valuation'));
assert.ok(registered.tools.has('business_break_even'));
assert.ok(registered.tools.has('business_unit_economics'));
assert.ok(registered.tools.has('business_macro_data'));
assert.ok(registered.tools.has('business_report'));
assert.equal(registered.routes.length, 3);
assert.ok(registered.routes.some((route) => route.path === '/business-analysis-kit/macro'));
assert.ok(registered.routes.some((route) => route.path === '/business-analysis-kit/report'));
assert.ok(registered.routes.some((route) => route.path === '/business-analysis-kit/translate'));
assert.ok(registered.skills.has('business-analysis'));
assert.match(registered.skills.get('business-analysis').content, /TAM/);
assert.ok(registered.services.has('businessAnalysis'));

const tool = registered.tools.get('business_market_size');
const result = await tool.execute({ currency: 'CNY', tam: 1000, serviceableShare: 0.5, obtainableShare: 0.2 }, {});
assert.deepEqual([result.tam, result.sam, result.som], [1000, 500, 100]);
assert.match(tool.output.render({}, result)[0].text, /TAM/);
const scorecardTool = registered.tools.get('business_scorecard');
const scorecardResult = await scorecardTool.execute({ dimensions: [{ name: 'A', weight: 1, score: 80, note: 'pipeline' }] }, {});
assert.match(scorecardTool.output.render({}, scorecardResult)[0].text, /pipeline/);

const registry = registered.services.get('businessAnalysis');
assert.equal(registry.listProviders().length, 1);
assert.equal(registry.listProviders()[0].id, 'worldbank');
const disposeProvider = registry.registerProvider({
  id: 'demo',
  name: 'Demo source',
  description: 'test provider',
  capabilities: ['financials'],
});
assert.equal(registry.listProviders().length, 2);
assert.throws(() => registry.registerProvider({ id: 'demo', name: 'Duplicate' }), /already registered/);
disposeProvider();
assert.equal(registry.listProviders().length, 1);

const dcfTool = registered.tools.get('business_dcf_valuation');
const dcfResult = await dcfTool.execute({
  baseFreeCashFlow: 100, discountRate: 0.1, growthRate: 0.08,
  terminalGrowthRate: 0.02, years: 5, netDebt: 200, sharesOutstanding: 100,
}, {});
assert.match(dcfTool.output.render({}, dcfResult)[0].text, /DCF/);
const macroTool = registered.tools.get('business_macro_data');
const catalog = await macroTool.execute({ mode: 'catalog' }, {});
assert.ok(catalog.catalog.length >= 10);
assert.match(macroTool.output.render({ mode: 'catalog' }, catalog)[0].text, /gdp_growth/);

// HTTP routes (handlers tested without a network or authentication layer)
const macroRoute = registered.routes.find((route) => route.path === '/business-analysis-kit/macro');
let macroBody = '';
const macroResponse = {
  setHeader() {},
  end(chunk) { macroBody = String(chunk); },
};
await macroRoute.handler({ method: 'GET', url: '/business-analysis-kit/macro?mode=catalog' }, macroResponse);
assert.equal(macroResponse.statusCode, 200);
assert.ok(JSON.parse(macroBody).catalog.length >= 10);

const reportRoute = registered.routes.find((route) => route.path === '/business-analysis-kit/report');
const reportRequest = new EventEmitter();
reportRequest.method = 'POST';
reportRequest.headers = { 'content-type': 'application/json' };
let reportBody = Buffer.alloc(0);
let reportFilenameHeader = '';
const reportResponse = {
  setHeader(name, value) { if (name === 'x-report-filename') reportFilenameHeader = value; },
  end(chunk) { reportBody = Buffer.from(chunk); },
};
const reportPending = reportRoute.handler(reportRequest, reportResponse);
process.nextTick(() => {
  reportRequest.emit('data', Buffer.from(JSON.stringify({ report: sampleReport, format: 'markdown', filename: 'route-test' })));
  reportRequest.emit('end');
});
await reportPending;
assert.equal(reportResponse.statusCode, 200);
assert.match(reportBody.toString('utf8'), /^# Example report/);
assert.equal(decodeURIComponent(reportFilenameHeader), 'route-test.md');

const translateRoute = registered.routes.find((route) => route.path === '/business-analysis-kit/translate');
const youdaoPayload = {
  ec: {
    word: [{
      usphone: 'ˈsɜːrvɪs',
      trs: [
        { tr: [{ l: { i: ['n. 服务；服役；仪式；维修'] } }] },
        { tr: [{ l: { i: ['v. 维修，检修；为……提供服务'] } }] },
      ],
    }],
  },
  web_trans: {
    'web-translation': [
      { key: 'service', trans: [{ value: '服务' }] },
    ],
  },
};
const originalFetch = globalThis.fetch;
const fetchCalls = [];
let youdaoAvailable = true;
let bingFailuresRemaining = 0;
let bingFailureStatus = 0;
function jsonResponse(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
globalThis.fetch = async (url, init = {}) => {
  const href = String(url);
  fetchCalls.push({ href, init });
  if (href.startsWith('https://dict.youdao.com/jsonapi')) {
    if (!youdaoAvailable) return new Response('unavailable', { status: 503 });
    return jsonResponse(youdaoPayload);
  }
  if (href.startsWith('https://edge.microsoft.com/translate/translatetext')) {
    if (bingFailuresRemaining > 0) {
      bingFailuresRemaining -= 1;
      throw new Error('temporary network error');
    }
    if (bingFailureStatus) return new Response('unavailable', { status: bingFailureStatus });
    const source = JSON.parse(init.body)[0];
    const translations = {
      'The quick brown fox jumps over the lazy dog.': '那只敏捷的棕色狐狸跳过了懒狗。',
      hello: '你好',
      chrome: '铬',
    };
    return jsonResponse([{ translations: [{ text: translations[source] || '示例译文' }] }]);
  }
  throw new Error(`Unexpected fetch: ${href}`);
};
async function requestTranslation(payload) {
  let body = '';
  const request = new EventEmitter();
  request.method = 'POST';
  request.headers = { 'content-type': 'application/json' };
  const response = {
    setHeader() {},
    end(chunk) { body = String(chunk); },
  };
  const pending = translateRoute.handler(request, response);
  process.nextTick(() => {
    request.emit('data', Buffer.from(JSON.stringify(payload)));
    request.emit('end');
  });
  await pending;
  return { status: response.statusCode, payload: JSON.parse(body) };
}

const translated = await requestTranslation({ text: 'hello' });
assert.equal(translated.status, 200);
assert.match(translated.payload.translation, /n\. 服务/);
assert.equal(translated.payload.phonetic, '/ˈsɜːrvɪs/');
const youdaoCall = fetchCalls.find((call) => call.href.startsWith('https://dict.youdao.com/jsonapi'));
assert.ok(youdaoCall);
assert.match(youdaoCall.href, /[?&]q=hello(?:&|$)/);
const wrappedWord = await translateSelection('`hello`');
assert.match(wrappedWord.translation, /n\. 服务/);
assert.equal(wrappedWord.phonetic, '/ˈsɜːrvɪs/');

const sentenceTranslation = await requestTranslation({
  text: 'The quick brown fox jumps over the lazy dog.',
});
assert.equal(sentenceTranslation.status, 200);
assert.equal(sentenceTranslation.payload.translation, '那只敏捷的棕色狐狸跳过了懒狗。');
assert.equal(sentenceTranslation.payload.phonetic, '');
const bingCall = fetchCalls.find((call) => call.href.startsWith('https://edge.microsoft.com/translate/translatetext'));
assert.ok(bingCall);
assert.equal(bingCall.init.method, 'POST');
assert.equal(JSON.parse(bingCall.init.body)[0], 'The quick brown fox jumps over the lazy dog.');
assert.match(bingCall.href, /[?&]to=zh-Hans(?:&|$)/);

const emptyTranslation = await requestTranslation({ text: '   ' });
assert.equal(emptyTranslation.status, 400);
assert.equal(emptyTranslation.payload.error, 'EMPTY_TEXT');

youdaoAvailable = false;
const fallbackTranslation = await requestTranslation({ text: 'chrome' });
assert.equal(fallbackTranslation.status, 200);
assert.equal(fallbackTranslation.payload.translation, '铬');
youdaoAvailable = true;

bingFailuresRemaining = 1;
const retriedTranslation = await requestTranslation({ text: 'The quick brown fox jumps over the lazy dog.' });
assert.equal(retriedTranslation.status, 200);
assert.equal(retriedTranslation.payload.translation, '那只敏捷的棕色狐狸跳过了懒狗。');
youdaoAvailable = false;
bingFailureStatus = 503;
const failedTranslation = await requestTranslation({ text: 'unavailable' });
assert.equal(failedTranslation.status, 502);
assert.equal(failedTranslation.payload.error, 'TRANSLATION_HTTP_ERROR');
bingFailureStatus = 0;
youdaoAvailable = true;
globalThis.fetch = originalFetch;

// Client bundle loads and registers the workbench, selection action, and translation overlay.
const clientCode = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8');
let clientPlugin;
const fakeReact = {
  Fragment: 'fragment',
  createElement: (...args) => args,
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useRef: (initial) => ({ current: initial }),
};
vm.runInNewContext(clientCode, {
  window: {
    __ModuleLoader__: {
      load(definition) {
        clientPlugin = definition.factory((name) => {
          if (name === 'react') return fakeReact;
          throw new Error(`unexpected require: ${name}`);
        });
      },
    },
  },
  console,
  setTimeout,
  clearTimeout,
  URL,
  URLSearchParams,
  Blob: class {},
  AbortController,
  fetch: async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        translation: 'n. 服务；服役；仪式；维修',
        phonetic: '/ˈsɜːrvɪs/',
      };
    },
  }),
});
assert.ok(clientPlugin, 'client module did not return a plugin');
assert.deepEqual(Array.from(clientPlugin.inject), ['slots', 'locale', 'layout']);
const clientRegistrations = [];
clientPlugin.apply({
  locale: { register() {}, bind() { return (key) => key; }, subscribe() { return () => {}; } },
  slots: {
    inject(key, callback) { callback(); return () => {}; },
    register(options, component) { clientRegistrations.push({ options, component }); return () => {}; },
  },
  layout: { selectPanel() {} },
});
assert.equal(clientRegistrations.length, 4);
assert.equal(clientRegistrations[0].options.name, 'sidebar.footer.action');
assert.equal(clientRegistrations[0].options.id, 'business-analysis-entry');
assert.equal(clientRegistrations[0].options.order, 7);
assert.equal(clientRegistrations[1].options.name, 'main');
assert.equal(clientRegistrations[1].options.key, 'business-analysis');
assert.equal(clientRegistrations[2].options.name, 'conversation.chat.selection-actions');
assert.equal(clientRegistrations[2].options.id, 'business-analysis-translate');
assert.equal(clientRegistrations[2].options.order, 10);
assert.equal(clientRegistrations[3].options.name, 'shell.overlay');
assert.equal(clientRegistrations[3].options.id, 'business-analysis-translate-overlay');
assert.equal(clientRegistrations[3].options.order, 20);
// Render the footer entry once with hook stubs: catches missing scope bindings
// such as an undefined JSX factory inside the slot component.
const footerElement = clientRegistrations[0].component({ wide: true });
assert.equal(typeof footerElement[0], 'function');
const footerTree = footerElement[0](footerElement[1]);
assert.equal(footerTree[0], fakeReact.Fragment);
assert.ok(footerTree.some((child) => Array.isArray(child) && child[0] === 'button'));

const selectionElement = clientRegistrations[2].component({
  readText: () => '`hello`',
  clearSelection() {},
  dismiss() {},
});
assert.equal(typeof selectionElement[0], 'function');
const selectionTree = selectionElement[0](selectionElement[1]);
assert.equal(selectionTree[0], fakeReact.Fragment);
const translateButton = selectionTree.find((child) => Array.isArray(child) && child[0] === 'button');
assert.ok(translateButton);
assert.equal(translateButton[2], 'Translate');

translateButton[1].onClick({
  currentTarget: { getBoundingClientRect() { return { left: 100, right: 160, top: 120, bottom: 138 }; } },
});
await new Promise((resolve) => setTimeout(resolve, 20));

const overlayElement = clientRegistrations[3].component({});
assert.equal(typeof overlayElement[0], 'function');
const overlayTree = overlayElement[0](overlayElement[1]);
assert.equal(overlayTree[0], fakeReact.Fragment);
function collectText(node) {
  if (typeof node === 'string') return [node];
  return Array.isArray(node) ? node.flatMap(collectText) : [];
}
const overlayText = collectText(overlayTree).join(' | ');
assert.match(overlayText, /ˈsɜːrvɪs/);
assert.match(overlayText, /n\. 服务/);
assert.match(overlayText, /Word meaning/);

console.log('All business-analysis-kit tests passed.');
