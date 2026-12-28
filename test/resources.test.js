import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_KEY, envFor, page, runCli, stubServer } from './helpers.js';
import { RESOURCES, flagFor } from '../src/resources.js';
import { VERSION } from '../src/version.js';

const contracts = [{ id: 11, status: 'ACTIVE' }, { id: 12, status: 'ACTIVE' }];
const stub = await stubServer((req) => {
  const url = new URL(req.url, 'http://stub');
  if (url.pathname.endsWith('/12/')) return { body: contracts[1] };
  if (url.pathname.endsWith('/7/')) return { body: { id: 7, email: 'a@example.com' } };
  return { body: page(url.pathname.includes('contracts') ? contracts : [{ id: 7 }]) };
});

const lastRequest = () => stub.requests.at(-1);
const lastQuery = () => new URL(lastRequest().url, 'http://stub').searchParams;

test('subscription-contracts list sends the filter and limit and prints the page', async () => {
  const result = await runCli(['subscription-contracts', 'list', '--status', 'ACTIVE', '--limit', '5'], { env: envFor(stub) });
  assert.equal(result.code, 0);
  assert.equal(new URL(lastRequest().url, 'http://stub').pathname, '/public/v1.0/subscription-contracts/');
  assert.equal(lastQuery().get('status'), 'ACTIVE');
  assert.equal(lastQuery().get('limit'), '5');
  assert.deepEqual(JSON.parse(result.stdout).results, contracts);
});

test('subscribers list calls the subscribers path', async () => {
  const result = await runCli(['subscribers', 'list', '--email', 'gmail'], { env: envFor(stub) });
  assert.equal(result.code, 0);
  assert.equal(new URL(lastRequest().url, 'http://stub').pathname, '/public/v1.0/subscribers/');
  assert.equal(lastQuery().get('email'), 'gmail');
});

test('get prints one record of each resource', async () => {
  const contract = await runCli(['subscription-contracts', 'get', '12'], { env: envFor(stub) });
  assert.equal(lastRequest().url, '/public/v1.0/subscription-contracts/12/');
  assert.deepEqual(JSON.parse(contract.stdout), contracts[1]);
  const subscriber = await runCli(['subscribers', 'get', '7'], { env: envFor(stub) });
  assert.equal(lastRequest().url, '/public/v1.0/subscribers/7/');
  assert.equal(JSON.parse(subscriber.stdout).id, 7);
});

test('every filter flag reaches the API as its own parameter', async () => {
  for (const [name, resource] of Object.entries(RESOURCES)) {
    for (const param of Object.keys(resource.filters)) {
      const result = await runCli([name, 'list', `--${flagFor(param)}`, 'v'], { env: envFor(stub) });
      assert.equal(result.code, 0, `${name} --${flagFor(param)}`);
      assert.deepEqual([...lastQuery().keys()], [param]);
    }
  }
});

test('an unknown filter is refused before any request, naming the accepted ones', async () => {
  const before = stub.requests.length;
  const result = await runCli(['subscribers', 'list', '--foo', 'x'], { env: envFor(stub) });
  assert.equal(result.code, 2);
  assert.equal(stub.requests.length, before);
  assert.match(result.stderr, /unknown filter --foo/);
  for (const flag of ['--email', '--first-name', '--last-name', '--state']) assert.ok(result.stderr.includes(flag));
  assert.ok(result.stderr.includes('subi endpoints'));
  assert.ok(result.stderr.includes(VERSION));
});

test('a bad id, verb or paging value is refused before any request', async () => {
  const before = stub.requests.length;
  for (const argv of [
    ['subscribers', 'get', '../api-key'],
    ['subscribers', 'get'],
    ['subscribers', 'delete', '1'],
    ['subscribers', 'list', '--limit', '0'],
    ['subscribers', 'list', '--limit', '101'],
    ['subscribers', 'list', '--offset', '-1'],
    ['subscribers', 'list', 'extra'],
    ['webhooks', 'list'],
  ]) {
    const result = await runCli(argv, { env: envFor(stub) });
    assert.equal(result.code, 2, argv.join(' '));
  }
  assert.equal(stub.requests.length, before);
});

test('an empty or repeated filter is refused before any request, since the API would return everything', async () => {
  const before = stub.requests.length;
  for (const [argv, message] of [
    [['--email', ''], /--email has an empty value/],
    [['--email='], /--email has an empty value/],
    [['--status', '  '], /--status has an empty value/],
    [['--status', 'ACTIVE', '--status', 'PAUSED'], /--status is given 2 times/],
  ]) {
    const result = await runCli(['subscription-contracts', 'list', ...argv], { env: envFor(stub) });
    assert.equal(result.code, 2, argv.join(' '));
    assert.match(result.stderr, message);
  }
  assert.equal(stub.requests.length, before);
});

test('every error is one line on stderr', async () => {
  for (const argv of [['subscribers', 'list', '--foo', 'x'], ['subscribers', 'list', 'extra'], ['subscribers', 'list', '--email', '--all']]) {
    const result = await runCli(argv, { env: { SUBI_API_KEY: API_KEY } });
    assert.equal(result.code, 2, argv.join(' '));
    assert.equal(result.stderr.trimEnd().split('\n').length, 1, result.stderr);
  }
});

test('every request carries the key header and the CLI user agent', async () => {
  await runCli(['subscribers', 'list'], { env: envFor(stub) });
  assert.equal(lastRequest().headers['x-api-key'], API_KEY);
  assert.equal(lastRequest().headers['user-agent'], `subi-cli/${VERSION} (node/${process.versions.node})`);
});

test('closes the stub server', () => stub.close());
