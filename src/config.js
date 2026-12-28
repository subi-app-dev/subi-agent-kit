import { DEFAULT_BASE_URL } from './resources.js';
import { authError, usageError } from './errors.js';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const KEY_SOURCE = 'Create a key in the Subi app under Settings > API keys, then set SUBI_API_KEY.';

export function readApiKey(env) {
  const key = (env.SUBI_API_KEY || '').trim();
  if (!key) throw authError(`SUBI_API_KEY is not set. ${KEY_SOURCE}`);
  return key;
}

export function readBaseUrl(env, warn) {
  const override = (env.SUBI_API_BASE_URL || '').trim();
  if (!override) return new URL(DEFAULT_BASE_URL);
  const url = parseUrl(override);
  if (!isSafeTransport(url)) {
    throw usageError(`SUBI_API_BASE_URL must be an https:// URL; refusing to send your API key to ${url.origin}.`);
  }
  warn(`subi: SUBI_API_BASE_URL is set; your API key goes to ${url.host}.`);
  return withTrailingSlash(url);
}

export const keyHelp = KEY_SOURCE;

function parseUrl(value) {
  try {
    return new URL(value);
  } catch {
    throw usageError('SUBI_API_BASE_URL is not a valid URL.');
  }
}

function isSafeTransport(url) {
  return url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname));
}

function withTrailingSlash(url) {
  const copy = new URL(url);
  if (!copy.pathname.endsWith('/')) copy.pathname += '/';
  copy.search = '';
  copy.hash = '';
  return copy;
}
