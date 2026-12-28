import { USER_AGENT } from './version.js';
import { authError, rateLimitError, redact, requestError } from './errors.js';

export const MAX_RETRIES = 5;
const MAX_RETRY_WAIT_MS = 60_000;
const ACCESS_HINT =
  "Create a key in the Subi app under Settings > API keys, then set SUBI_API_KEY. The public API needs a Subi plan that includes it, or the 'API, webhook & MCP access' add-on.";

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createClient({ apiKey, baseUrl, fetchImpl = fetch, sleep = defaultSleep, log = () => {} }) {
  const headers = { 'X-Api-Key': apiKey, 'User-Agent': USER_AGENT, Accept: 'application/json' };

  async function getJson(url) {
    for (let attempt = 0; ; attempt += 1) {
      log(`subi: GET ${url.href}`);
      const response = await send(url);
      if (response.status !== 429) return readBody(response);
      if (attempt === MAX_RETRIES) {
        throw rateLimitError(`rate limited by the Subi API (60 requests/minute per key); gave up after ${MAX_RETRIES} retries.`);
      }
      await sleep(retryDelayMs(response.headers.get('retry-after'), attempt));
    }
  }

  async function send(url) {
    try {
      return await fetchImpl(url, { headers, redirect: 'manual' });
    } catch (error) {
      throw requestError(`could not reach ${url.host}: ${redact(error.cause?.message || error.message, apiKey)}`);
    }
  }

  async function readBody(response) {
    const text = await readText(response);
    if (response.ok) return parseJson(text);
    throw errorFor(response, detailOf(redact(text, apiKey)));
  }

  async function readText(response) {
    try {
      return await response.text();
    } catch (error) {
      throw requestError(`the connection broke while reading the API's answer: ${redact(error.cause?.message || error.message, apiKey)}`);
    }
  }

  function errorFor(response, detail) {
    const safeDetail = redact(detail, apiKey);
    if (response.status === 401 || response.status === 403) {
      return authError(`${safeDetail || 'access refused'} (HTTP ${response.status}). ${ACCESS_HINT}`);
    }
    if (response.status >= 300 && response.status < 400) {
      return requestError(`the API answered a redirect (HTTP ${response.status}); not following it with your key.`);
    }
    return requestError(`the API answered HTTP ${response.status}${safeDetail ? `: ${safeDetail}` : ''}`);
  }

  function followable(next) {
    if (!next) return null;
    const url = parseNext(next);
    if (url.origin !== baseUrl.origin || !url.pathname.startsWith(baseUrl.pathname)) {
      throw requestError(`the API's next page points outside ${baseUrl.origin}${baseUrl.pathname}; not sending your key there.`);
    }
    return url;
  }

  return { getJson, followable };
}

export function retryDelayMs(retryAfter, attempt) {
  const seconds = Number(retryAfter);
  if (retryAfter !== null && retryAfter !== '' && Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_WAIT_MS);
  }
  const date = retryAfter ? Date.parse(retryAfter) : NaN;
  if (Number.isFinite(date)) return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_WAIT_MS);
  return Math.min(1000 * 2 ** attempt, MAX_RETRY_WAIT_MS);
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw requestError('the API answered with something that is not JSON.');
  }
}

function parseNext(next) {
  try {
    return new URL(next);
  } catch {
    throw requestError("the API's next page is not a valid URL.");
  }
}

function detailOf(text) {
  try {
    const body = JSON.parse(text);
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      if (typeof body.detail === 'string') return body.detail;
      const { documentation_url: _ignored, ...rest } = body;
      return JSON.stringify(rest);
    }
    return JSON.stringify(body);
  } catch {
    return text.trim().slice(0, 300);
  }
}
