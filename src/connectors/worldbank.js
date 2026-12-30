export const WORLD_BANK_SOURCE = 'World Bank Open Data';
export const WORLD_BANK_SOURCE_URL = 'https://data.worldbank.org/';

export const WORLD_BANK_CATALOG = [
  { alias: 'gdp_current_usd', code: 'NY.GDP.MKTP.CD', name: 'GDP (current US$)', unit: 'current US$' },
  { alias: 'gdp_growth', code: 'NY.GDP.MKTP.KD.ZG', name: 'GDP growth (annual %)', unit: '%' },
  { alias: 'gdp_per_capita', code: 'NY.GDP.PCAP.CD', name: 'GDP per capita (current US$)', unit: 'current US$' },
  { alias: 'population', code: 'SP.POP.TOTL', name: 'Population, total', unit: 'people' },
  { alias: 'population_growth', code: 'SP.POP.GROW', name: 'Population growth (annual %)', unit: '%' },
  { alias: 'inflation', code: 'FP.CPI.TOTL.ZG', name: 'Inflation, consumer prices (annual %)', unit: '%' },
  { alias: 'unemployment', code: 'SL.UEM.TOTL.ZS', name: 'Unemployment, total (% of total labor force) (modeled ILO estimate)', unit: '%' },
  { alias: 'exports_pct_gdp', code: 'NE.EXP.GNFS.ZS', name: 'Exports of goods and services (% of GDP)', unit: '%' },
  { alias: 'imports_pct_gdp', code: 'NE.IMP.GNFS.ZS', name: 'Imports of goods and services (% of GDP)', unit: '%' },
  { alias: 'fdi_net_inflows_pct_gdp', code: 'BX.KLT.DINV.WD.GD.ZS', name: 'Foreign direct investment, net inflows (% of GDP)', unit: '%' },
  { alias: 'rd_expenditure_pct_gdp', code: 'GB.XPD.RSDV.GD.ZS', name: 'Research and development expenditure (% of GDP)', unit: '%' },
  { alias: 'internet_users_pct', code: 'IT.NET.USER.ZS', name: 'Individuals using the Internet (% of population)', unit: '%' },
  { alias: 'urban_population_pct', code: 'SP.URB.TOTL.IN.ZS', name: 'Urban population (% of total population)', unit: '%' },
  { alias: 'manufacturing_pct_gdp', code: 'NV.IND.MANF.ZS', name: 'Manufacturing, value added (% of GDP)', unit: '%' },
  { alias: 'mobile_subscriptions_per_100', code: 'IT.CEL.SETS.P2', name: 'Mobile cellular subscriptions (per 100 people)', unit: 'per 100 people' },
  { alias: 'labor_force_participation', code: 'SL.TLF.CACT.ZS', name: 'Labor force participation rate, total (% of total population ages 15+) (modeled ILO estimate)', unit: '%' },
];

const MAX_COUNTRIES = 5;
const MAX_INDICATORS = 5;
const MAX_YEAR_SPAN = 60;
const PER_PAGE = 1000;
const MAX_PAGES = 8;
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map();

function optionalString(value, key) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new Error(`"${key}" must be a string.`);
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

export function getWorldBankCatalog() {
  return WORLD_BANK_CATALOG.map((item) => ({ ...item }));
}

export function resolveWorldBankIndicator(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('Each World Bank indicator must be a non-empty string.');
  }
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  const alias = WORLD_BANK_CATALOG.find((item) => item.alias === lower);
  if (alias) return { key: alias.alias, code: alias.code, name: alias.name, unit: alias.unit };
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(trimmed)) {
    throw new Error(`Invalid World Bank indicator code "${trimmed}".`);
  }
  const code = trimmed.toUpperCase();
  return { key: code, code, name: code, unit: '' };
}

export function parseCountries(value) {
  let items;
  if (Array.isArray(value)) items = value;
  else if (typeof value === 'string') items = value.split(/[,;\s]+/);
  else throw new Error('"countries" must be an array of ISO3 country codes (or a comma-separated string).');
  const countries = [];
  for (const item of items) {
    if (typeof item !== 'string') throw new Error('Each country must be a string ISO3 code.');
    const code = item.trim().toUpperCase();
    if (code === '') continue;
    if (!/^[A-Z]{3}$/.test(code)) throw new Error(`Invalid country code "${item}"; use ISO3 codes such as CHN, USA or WLD.`);
    if (!countries.includes(code)) countries.push(code);
  }
  if (countries.length === 0) throw new Error('Provide at least one country ISO3 code.');
  if (countries.length > MAX_COUNTRIES) throw new Error(`At most ${MAX_COUNTRIES} countries are supported per request.`);
  return countries;
}

export function parseWorldBankIndicators(value) {
  let items;
  if (Array.isArray(value)) items = value;
  else if (typeof value === 'string') items = value.split(/[,;\s]+/);
  else throw new Error('"indicators" must be an array of World Bank indicator codes/aliases (or a comma-separated string).');
  const indicators = [];
  const seen = new Set();
  for (const item of items) {
    const resolved = resolveWorldBankIndicator(item);
    if (seen.has(resolved.code)) continue;
    seen.add(resolved.code);
    indicators.push(resolved);
  }
  if (indicators.length === 0) throw new Error('Provide at least one indicator alias or World Bank indicator code.');
  if (indicators.length > MAX_INDICATORS) throw new Error(`At most ${MAX_INDICATORS} indicators are supported per request.`);
  return indicators;
}

export function parseWorldBankYears(startYearValue, endYearValue) {
  const currentYear = new Date().getFullYear();
  let startYear = startYearValue === undefined || startYearValue === null || startYearValue === ''
    ? undefined
    : Number(startYearValue);
  let endYear = endYearValue === undefined || endYearValue === null || endYearValue === ''
    ? undefined
    : Number(endYearValue);
  if (startYear !== undefined && !Number.isInteger(startYear)) throw new Error('"startYear" must be an integer.');
  if (endYear !== undefined && !Number.isInteger(endYear)) throw new Error('"endYear" must be an integer.');
  if (endYear === undefined) endYear = currentYear - 1;
  if (startYear === undefined) startYear = endYear - 9;
  if (startYear < 1960 || endYear > currentYear) {
    throw new Error(`Years must be between 1960 and ${currentYear}.`);
  }
  if (startYear > endYear) throw new Error('"startYear" must be less than or equal to "endYear".');
  if (endYear - startYear > MAX_YEAR_SPAN) throw new Error(`At most ${MAX_YEAR_SPAN + 1} years are supported per request.`);
  return { startYear, endYear };
}

function requestSignal(signal) {
  const timeout = AbortSignal.timeout(20000);
  if (!signal) return timeout;
  return typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : signal;
}

function buildUrl(countries, indicatorCode, startYear, endYear, page) {
  const countryPart = encodeURIComponent(countries.join(';'));
  const indicatorPart = encodeURIComponent(indicatorCode);
  return `https://api.worldbank.org/v2/country/${countryPart}/indicator/${indicatorPart}?format=json&date=${startYear}:${endYear}&per_page=${PER_PAGE}&page=${page}`;
}

async function fetchJson(url, signal) {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) return cached.json;
  const response = await fetch(url, {
    signal: requestSignal(signal),
    headers: { accept: 'application/json', 'user-agent': 'dsh-business-analysis-kit/0.3.0' },
  });
  if (!response.ok) throw new Error(`World Bank API request failed with HTTP ${response.status}.`);
  const json = await response.json();
  cache.set(url, { time: Date.now(), json });
  if (cache.size > 100) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  return json;
}

function formatWorldBankMessage(message) {
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) {
    return message.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const parts = [];
        if (item.key) parts.push(String(item.key));
        if (item.value !== undefined) parts.push(String(item.value));
        if (item.message) parts.push(formatWorldBankMessage(item.message));
        return parts.length > 0 ? parts.join(': ') : JSON.stringify(item);
      }
      return String(item);
    }).join('; ');
  }
  if (message && typeof message === 'object') return JSON.stringify(message);
  return String(message);
}

function responseError(json) {
  if (Array.isArray(json) && json.length === 1 && json[0] && json[0].message) {
    return new Error(`World Bank API error: ${formatWorldBankMessage(json[0].message)}`);
  }
  if (json && !Array.isArray(json)) {
    return new Error(`World Bank API error: ${String(json.message ?? JSON.stringify(json)).slice(0, 500)}`);
  }
  return null;
}

async function fetchIndicator(indicator, countries, startYear, endYear, signal, warnings) {
  const first = await fetchJson(buildUrl(countries, indicator.code, startYear, endYear, 1), signal);
  const error = responseError(first);
  if (error) throw error;
  if (!Array.isArray(first) || first.length === 0) throw new Error('Unexpected World Bank API response.');
  const meta = first[0] ?? {};
  let items = Array.isArray(first[1]) ? first[1] : [];
  const pages = Number.isInteger(meta.pages) ? meta.pages : 1;
  if (pages > MAX_PAGES) {
    warnings.push(`${indicator.code}: World Bank returned ${pages} pages; only the first ${MAX_PAGES} were read.`);
  }
  for (let page = 2; page <= Math.min(pages, MAX_PAGES); page += 1) {
    const next = await fetchJson(buildUrl(countries, indicator.code, startYear, endYear, page), signal);
    const nextError = responseError(next);
    if (nextError) throw nextError;
    if (Array.isArray(next) && Array.isArray(next[1])) items = items.concat(next[1]);
  }

  let name = indicator.name;
  let unit = indicator.unit;
  if (items.length > 0) {
    if (items[0].indicator && typeof items[0].indicator.value === 'string') name = items[0].indicator.value;
    if (typeof items[0].unit === 'string' && items[0].unit.trim() !== '') unit = items[0].unit;
  }

  const byCountry = new Map();
  for (const item of items) {
    if (!item || item.value === null || item.value === undefined) continue;
    const code = String(item.countryiso3code || item.country?.id || '').toUpperCase();
    if (!code) continue;
    const value = Number(item.value);
    const year = String(item.date);
    if (!Number.isFinite(value) || !/^\d{4}$/.test(year)) continue;
    if (!byCountry.has(code)) {
      byCountry.set(code, {
        countryCode: code,
        countryName: item.country?.value || code,
        observations: [],
      });
    }
    byCountry.get(code).observations.push({ year: Number(year), value });
  }

  const series = [];
  for (const country of countries) {
    const entry = byCountry.get(country);
    if (!entry || entry.observations.length === 0) {
      warnings.push(`No observations found for ${indicator.code} / ${country} in ${startYear}-${endYear}.`);
      continue;
    }
    entry.observations.sort((a, b) => a.year - b.year);
    series.push({
      indicatorCode: indicator.code,
      indicatorName: name,
      unit,
      countryCode: entry.countryCode,
      countryName: entry.countryName,
      observations: entry.observations,
    });
  }
  return series;
}

/**
 * Fetch a bounded set of World Bank macro/development indicators.
 * Network only; never persists user data.
 */
export async function fetchWorldBankData(input = {}, options = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Macro data input must be an object.');
  }
  const countries = parseCountries(input.countries);
  const indicators = parseWorldBankIndicators(input.indicators);
  const { startYear, endYear } = parseWorldBankYears(input.startYear, input.endYear);
  const signal = options.signal;
  const warnings = [];
  const series = [];
  const resolvedIndicators = [];

  for (const indicator of indicators) {
    const fetched = await fetchIndicator(indicator, countries, startYear, endYear, signal, warnings);
    series.push(...fetched);
    const first = fetched[0];
    resolvedIndicators.push({
      key: indicator.key,
      code: indicator.code,
      name: first ? first.indicatorName : indicator.name,
      unit: first ? first.unit : indicator.unit,
    });
  }

  return {
    source: WORLD_BANK_SOURCE,
    sourceUrl: WORLD_BANK_SOURCE_URL,
    retrievedAt: new Date().toISOString(),
    query: { countries, startYear, endYear, indicators: resolvedIndicators },
    series,
    warnings,
    notes: [
      'World Bank 数据可能滞后 1-2 年；不同指标的覆盖范围和国家不同。',
      '报告或结论中使用这些数据时，请注明指标代码、国家代码、数据年份与获取日期。',
      '数值按 API 返回的原始单位与单位标签展示，未做币种换算或通胀调整。',
    ],
  };
}

export function renderMacroData(result) {
  const lines = ['### 宏观经济数据（World Bank Open Data）'];
  if (result.query) {
    lines.push(`国家 Countries: ${result.query.countries.join(', ')} | 年份 Years: ${result.query.startYear}-${result.query.endYear}`);
  }
  lines.push(`数据来源 Source: ${result.source}（${result.sourceUrl}）`, `获取时间 Retrieved: ${result.retrievedAt}`);

  const groups = new Map();
  for (const series of result.series || []) {
    if (!groups.has(series.indicatorCode)) {
      groups.set(series.indicatorCode, {
        name: series.indicatorName,
        unit: series.unit,
        series: [],
      });
    }
    groups.get(series.indicatorCode).series.push(series);
  }

  if (groups.size === 0) {
    lines.push('', '未找到可用的观测值。');
  }

  for (const [code, group] of groups.entries()) {
    lines.push('', `#### ${group.name}（${code}）${group.unit ? ` · 单位 Unit: ${group.unit}` : ''}`);
    const countries = group.series.map((series) => ({
      code: series.countryCode,
      name: series.countryName,
      byYear: new Map(series.observations.map((item) => [item.year, item.value])),
    }));
    const years = [...new Set(group.series.flatMap((series) => series.observations.map((item) => item.year)))].sort((a, b) => a - b);
    lines.push('', `| 年份 Year | ${countries.map((country) => `${country.name} (${country.code})`).join(' | ')} |`);
    lines.push(`|---:|${countries.map(() => '---:').join('|')}|`);
    for (const year of years) {
      const cells = countries.map((country) => {
        const value = country.byYear.get(year);
        return value === undefined ? '—' : new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(value);
      });
      lines.push(`| ${year} | ${cells.join(' | ')} |`);
    }
  }

  if (Array.isArray(result.warnings) && result.warnings.length > 0) {
    lines.push('', '**警告 Warnings**');
    for (const warning of result.warnings) lines.push(`- ${warning}`);
  }
  if (Array.isArray(result.notes) && result.notes.length > 0) {
    lines.push('', '**说明 Notes**');
    for (const note of result.notes) lines.push(`- ${note}`);
  }
  return lines.join('\n');
}

export function renderMacroCatalog() {
  const lines = [
    '### World Bank 常用指标目录（别名 Alias / 代码 Code）',
    '',
    '| 别名 Alias | 指标代码 Code | 名称 Name | 单位 Unit |',
    '|---|---|---|---|',
  ];
  for (const item of WORLD_BANK_CATALOG) {
    lines.push(`| ${item.alias} | ${item.code} | ${item.name} | ${item.unit} |`);
  }
  lines.push('', '也可以直接传入其他 World Bank indicator code；countries 使用 ISO3 代码（如 CHN、USA、WLD）。');
  return lines.join('\n');
}

// Exported for tests and routes.
export const worldBankInternals = {
  buildUrl,
  parseWorldBankYears,
  formatWorldBankMessage,
};
