import { PAGE_SIZE, RESOURCES, filterFlags } from '../resources.js';
import { parseOptions } from '../args.js';
import { usageError } from '../errors.js';
import { PACKAGE_NAME, VERSION } from '../version.js';

const PAGING = { limit: { type: 'string' }, offset: { type: 'string' }, all: { type: 'boolean' } };

export function parseListArgs(resourceName, args) {
  const flags = filterFlags(resourceName);
  const options = { ...PAGING, ...Object.fromEntries(Object.keys(flags).map((flag) => [flag, { type: 'string' }])) };
  const { values, positionals } = parseOptions(args, options, () => acceptedFilters(resourceName), 'filter');
  if (positionals.length) throw usageError(`unexpected argument ${positionals[0]}. ${acceptedFilters(resourceName)}`);
  const query = new URLSearchParams();
  for (const [flag, param] of Object.entries(flags)) if (values[flag] !== undefined) query.set(param, values[flag]);
  return { query, paging: paging(values) };
}

export async function runList({ resourceName, args, client, baseUrl }) {
  const { query, paging: page } = parseListArgs(resourceName, args);
  if (page.limit !== undefined) query.set('limit', page.limit);
  if (page.offset !== undefined) query.set('offset', page.offset);
  if (page.all && page.limit === undefined) query.set('limit', String(PAGE_SIZE.max));
  const url = new URL(RESOURCES[resourceName].path, baseUrl);
  url.search = query.toString();
  return page.all ? collectAll(client, url) : client.getJson(url);
}

export function acceptedFilters(resourceName) {
  const flags = Object.keys(filterFlags(resourceName)).map((flag) => `--${flag}`);
  return `Accepted filters for ${resourceName} list: ${flags.join(', ')}; paging: --limit, --offset, --all. Run "subi endpoints" for what each one does. ${PACKAGE_NAME} ${VERSION} knows the API's filters as of its release; a filter the API added later needs a newer version.`;
}

async function collectAll(client, firstUrl) {
  const rows = [];
  for (let url = firstUrl; url; ) {
    const page = await client.getJson(url);
    rows.push(...(page.results || []));
    url = client.followable(page.next);
  }
  return rows;
}

function paging(values) {
  return {
    limit: values.limit === undefined ? undefined : integerIn(values.limit, '--limit', 1, PAGE_SIZE.max),
    offset: values.offset === undefined ? undefined : integerIn(values.offset, '--offset', 0, Number.MAX_SAFE_INTEGER),
    all: Boolean(values.all),
  };
}

function integerIn(text, flag, min, max) {
  const number = Number(text);
  if (!/^\d+$/.test(text) || number < min || number > max) {
    throw usageError(`${flag} must be a whole number from ${min} to ${max === PAGE_SIZE.max ? max : 'up'}.`);
  }
  return String(number);
}
