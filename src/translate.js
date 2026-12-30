const YOUDAO_ENDPOINT = 'https://dict.youdao.com/jsonapi';
const BING_ENDPOINT = 'https://edge.microsoft.com/translate/translatetext';
const BING_TARGET_LANGUAGE = 'zh-Hans';
const REQUEST_TIMEOUT_MS = 12000;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const ENGLISH_WORD = /^[A-Za-z]+(?:['’-][A-Za-z]+)*$/;

export class TranslationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'TranslationError';
    this.code = code;
  }
}

function normalizedSource(input) {
  let text = String(input ?? '').trim();
  for (let pass = 0; pass < 2; pass += 1) {
    const unwrapped = text.replace(/^(`+)([\s\S]*?)\1$/, '$2').trim();
    if (unwrapped === text) break;
    text = unwrapped;
  }
  return text;
}

function requestTimeoutError() {
  return new TranslationError('TRANSLATION_TIMEOUT', 'Translation timed out.');
}

async function responseJson(response, provider) {
  if (!response.body) {
    throw new TranslationError('TRANSLATION_INVALID_RESPONSE', `${provider} returned an empty response body.`);
  }
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new TranslationError('TRANSLATION_RESPONSE_LIMIT', `${provider} response exceeded the size limit.`);
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new TranslationError('TRANSLATION_INVALID_RESPONSE', `${provider} returned invalid JSON.`);
  }
}

async function requestJson(url, init, signal, provider) {
  let response;
  try {
    response = await fetch(url, {
      ...init,
      redirect: 'error',
      credentials: 'omit',
      signal,
    });
  } catch {
    if (signal.aborted) throw requestTimeoutError();
    throw new TranslationError('TRANSLATION_REQUEST_FAILED', `${provider} request failed.`);
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new TranslationError('TRANSLATION_HTTP_ERROR', `${provider} returned HTTP ${response.status}.`);
  }
  return responseJson(response, provider);
}

function bingTranslation(payload) {
  const translated = Array.isArray(payload)
    ? payload[0]?.translations?.[0]?.text
    : undefined;
  if (typeof translated !== 'string' || translated.trim() === '') {
    throw new TranslationError('TRANSLATION_INVALID_RESPONSE', 'Bing returned an invalid translation.');
  }
  return translated.trim();
}

async function translateWithBing(text, signal) {
  const url = new URL(BING_ENDPOINT);
  url.searchParams.set('to', BING_TARGET_LANGUAGE);
  url.searchParams.set('isEnterpriseClient', 'false');
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (signal.aborted) throw requestTimeoutError();
    try {
      const payload = await requestJson(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify([text]),
      }, signal, 'Bing');
      return bingTranslation(payload);
    } catch (error) {
      if (signal.aborted) throw requestTimeoutError();
      if (attempt === 1 || error?.code !== 'TRANSLATION_REQUEST_FAILED') throw error;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }
  throw new TranslationError('TRANSLATION_REQUEST_FAILED', 'Bing request failed.');
}

function plainText(value) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function youdaoDictionary(payload, source) {
  const entry = payload?.ec?.word?.[0];
  if (!entry) return null;
  const senses = [];
  for (const group of Array.isArray(entry.trs) ? entry.trs : []) {
    for (const tr of Array.isArray(group?.tr) ? group.tr : []) {
      for (const line of Array.isArray(tr?.l?.i) ? tr.l.i : []) {
        const text = plainText(line);
        if (text && !senses.includes(text)) senses.push(text);
      }
    }
  }
  if (senses.length === 0) return null;

  const phoneticSource = plainText(entry.usphone || entry.ukphone);
  const phonetic = phoneticSource ? `/${phoneticSource}/` : '';
  const groups = Array.isArray(payload?.['web_trans']?.['web-translation'])
    ? payload['web_trans']['web-translation']
    : [];
  const matchingGroup = groups.find((group) => String(group?.key || '').toLowerCase() === source.toLowerCase())
    || groups[0];
  const webMeaning = plainText(matchingGroup?.trans?.[0]?.value);
  const dictionaryText = senses.join('\n');
  const web = webMeaning && !dictionaryText.includes(webMeaning.replace(/[；;，,]/g, ''))
    ? `网络释义：${webMeaning}`
    : '';
  return {
    translation: web ? `${dictionaryText}\n\n${web}` : dictionaryText,
    phonetic,
  };
}

async function translateWithYoudao(text, signal) {
  const url = new URL(YOUDAO_ENDPOINT);
  url.searchParams.set('q', text);
  const payload = await requestJson(url, {
    method: 'GET',
    headers: {
      accept: 'application/json',
      'user-agent': 'Mozilla/5.0 (compatible; dsh-business-analysis-kit/0.3.0)',
    },
  }, signal, 'Youdao');
  return youdaoDictionary(payload, text);
}

/**
 * Translate selected English text.
 *
 * Single words use Youdao's free dictionary data (senses, phonetics) and fall
 * back to Bing. Sentences and paragraphs use Bing's anonymous translation
 * endpoint. Both providers are called from the Host, so no browser CORS or
 * credential handling is required.
 */
export async function translateSelection(input) {
  const text = normalizedSource(input);
  if (!text) throw new TranslationError('EMPTY_TEXT', 'No text was selected.');
  if (text.length > 4000) {
    throw new TranslationError('TRANSLATION_TEXT_LIMIT', 'Selected text is too long.');
  }

  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  if (ENGLISH_WORD.test(text)) {
    try {
      const dictionary = await translateWithYoudao(text, signal);
      if (dictionary) return dictionary;
    } catch (error) {
      if (error?.code === 'TRANSLATION_TIMEOUT' || signal.aborted) throw requestTimeoutError();
      // Fall through to the general translation provider.
    }
  }
  try {
    return { translation: await translateWithBing(text, signal), phonetic: '' };
  } catch (error) {
    if (signal.aborted) throw requestTimeoutError();
    throw error;
  }
}
