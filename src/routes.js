import {
  fetchWorldBankData,
  getWorldBankCatalog,
  WORLD_BANK_SOURCE,
  WORLD_BANK_SOURCE_URL,
} from './connectors/worldbank.js';
import {
  generateReport,
  reportFileMeta,
  reportFilename,
  sanitizeReportBaseName,
} from './report/export.js';
import { translateSelection } from './translate.js';

export const MACRO_ROUTE = '/business-analysis-kit/macro';
export const REPORT_ROUTE = '/business-analysis-kit/report';
export const TRANSLATE_ROUTE = '/business-analysis-kit/translate';

const MAX_REPORT_BODY_BYTES = 1024 * 1024;
const MAX_TRANSLATE_BODY_BYTES = 64 * 1024;

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        const error = new Error('Request body too large.');
        error.code = 'BODY_TOO_LARGE';
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function serveMacro(req, res) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.searchParams.get('mode') === 'catalog') {
      sendJson(res, 200, {
        source: WORLD_BANK_SOURCE,
        sourceUrl: WORLD_BANK_SOURCE_URL,
        retrievedAt: new Date().toISOString(),
        catalog: getWorldBankCatalog(),
      });
      return;
    }
    const countries = url.searchParams.get('countries') || '';
    const indicators = url.searchParams.get('indicators') || '';
    const startYear = url.searchParams.get('startYear') || undefined;
    const endYear = url.searchParams.get('endYear') || undefined;
    if (!countries || !indicators) {
      sendJson(res, 400, { error: 'countries and indicators are required.' });
      return;
    }
    const result = await fetchWorldBankData({ countries, indicators, startYear, endYear });
    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

async function serveReport(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendJson(res, 415, { error: 'Content-Type must be application/json.' });
    return;
  }
  try {
    const text = await readBody(req, MAX_REPORT_BODY_BYTES);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      sendJson(res, 400, { error: 'Request body must be valid JSON.' });
      return;
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      sendJson(res, 400, { error: 'Request body must be an object with report, format and optional filename.' });
      return;
    }
    const format = typeof body.format === 'string' ? body.format : 'markdown';
    const generated = await generateReport(body.report, format);
    const filename = typeof body.filename === 'string' && body.filename.trim() !== ''
      ? `${sanitizeReportBaseName(body.filename)}.${generated.extension}`
      : reportFilename(format, body.report?.title);
    res.statusCode = 200;
    res.setHeader('content-type', generated.mime);
    res.setHeader('cache-control', 'no-store');
    res.setHeader('content-disposition', `attachment; filename="${generated.extension === 'json' ? 'report.json' : `business-analysis-report.${generated.extension}`}"; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.setHeader('x-report-filename', encodeURIComponent(filename));
    res.setHeader('content-length', String(generated.bytes.length));
    res.end(generated.bytes);
  } catch (error) {
    sendJson(res, 400, { error: error instanceof Error ? error.message : String(error) });
  }
}

function translateFailureStatus(code) {
  if (code === 'TRANSLATION_TEXT_LIMIT') return 413;
  if (code === 'TRANSLATION_TIMEOUT') return 504;
  return 502;
}

async function serveTranslate(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' });
    return;
  }
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendJson(res, 415, { error: 'INVALID_CONTENT_TYPE' });
    return;
  }

  let text;
  try {
    text = await readBody(req, MAX_TRANSLATE_BODY_BYTES);
  } catch (error) {
    const code = error && typeof error === 'object' && error.code === 'BODY_TOO_LARGE'
      ? 'TRANSLATION_TEXT_LIMIT'
      : 'INVALID_REQUEST';
    sendJson(res, code === 'TRANSLATION_TEXT_LIMIT' ? 413 : 400, { error: code });
    return;
  }

  let body;
  try {
    body = JSON.parse(text);
  } catch {
    sendJson(res, 400, { error: 'INVALID_REQUEST' });
    return;
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    sendJson(res, 400, { error: 'INVALID_REQUEST' });
    return;
  }
  const input = typeof body.text === 'string' ? body.text.trim() : '';
  if (!input) {
    sendJson(res, 400, { error: 'EMPTY_TEXT' });
    return;
  }

  try {
    const result = await translateSelection(input);
    sendJson(res, 200, {
      translation: result.translation,
      phonetic: result.phonetic || '',
    });
  } catch (error) {
    const code = error && typeof error === 'object' && typeof error.code === 'string'
      ? error.code
      : 'TRANSLATION_FAILED';
    sendJson(res, translateFailureStatus(code), { error: code });
  }
}

export function registerRoutes(ctx) {
  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'exact',
      path: MACRO_ROUTE,
      handler: (req, res) => serveMacro(req, res),
    }), 'business-analysis-kit: macro route');
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'exact',
      path: REPORT_ROUTE,
      handler: (req, res) => serveReport(req, res),
    }), 'business-analysis-kit: report route');
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'exact',
      path: TRANSLATE_ROUTE,
      handler: (req, res) => serveTranslate(req, res),
    }), 'business-analysis-kit: translate route');
  });
}

export const routeInternals = {
  reportFileMeta,
};
