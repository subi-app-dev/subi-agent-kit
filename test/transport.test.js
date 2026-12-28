import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_KEY, envFor, page, runCli, stubServer } from './helpers.js';
import { MAX_RETRIES, retryDelayMs } from '../src/client.js';

async function withStub(handler, body) {
  const stub = await stubServer(handler);
  try {
    return await body(stub);
  } finally {
    await stub.close();
  }
}

const assertKeyHidden = (result) => {
  assert.ok(!result.stdout.includes(API_KEY), 'key in stdout');
  assert.ok(!result.stderr.includes(API_KEY), 'key in stderr');
};

test('--all follows next over three pages and returns every row once', () =>
  withStub(
    (req) => {
      const offset = Number(new URL(req.url, 'http://stub').searchParams.get('offset') || 0);
      const next = offset < 4 ? `${stubBase(req)}subscribers/?limit=2&offset=${offset + 2}` : null;
      return { body: page([{ id: offset + 1 }, { id: offset + 2 }], next) };
    },
    async (stub) => {
      const result = await runCli(['subscribers', 'list', '--all', '--limit', '2'], { env: envFor(stub) });
      assert.equal(result.code, 0);
      assert.deepEqual(JSON.parse(result.stdout).map((row) => row.id), [1, 2, 3, 4, 5, 6]);
      assert.equal(stub.requests.length, 3);
    },
  ));

test('--all asks for the largest page when no limit is given', () =>
  withStub(
    () => ({ body: page([]) }),
    async (stub) => {
      await runCli(['subscribers', 'list', '--all'], { env: envFor(stub) });
      assert.equal(new URL(stub.requests[0].url, 'http://stub').searchParams.get('limit'), '100');
    },
  ));

test('--all never sends the key to a next page on another origin', async () => {
  const elsewhere = await stubServer(() => ({ body: page([]) }));
  await withStub(
    () => ({ body: page([{ id: 1 }], `${elsewhere.baseUrl}subscribers/?offset=1`) }),
    async (stub) => {
      const result = await runCli(['subscribers', 'list', '--all'], { env: envFor(stub) });
      assert.equal(result.code, 5);
      assert.equal(elsewhere.requests.length, 0);
    },
  );
  await elsewhere.close();
});

test('a missing key exits 3 without any request', () =>
  withStub(null, async (stub) => {
    const result = await runCli(['subscribers', 'list'], { env: { SUBI_API_BASE_URL: stub.baseUrl } });
    assert.equal(result.code, 3);
    assert.match(result.stderr, /SUBI_API_KEY/);
    assert.match(result.stderr, /Settings > API keys/);
    assert.equal(stub.requests.length, 0);
  }));

test('a refused key exits 3 with the API detail and where keys are made, never the key', () =>
  withStub(
    () => ({ status: 403, body: { detail: 'Invalid or expired API key.', documentation_url: 'https://x/redoc/' } }),
    async (stub) => {
      const result = await runCli(['subscribers', 'list', '--verbose'], { env: envFor(stub) });
      assert.equal(result.code, 3);
      assert.match(result.stderr, /Invalid or expired API key/);
      assert.match(result.stderr, /SUBI_API_KEY/);
      assertKeyHidden(result);
    },
  ));

test('a 401 is an auth error too', () =>
  withStub(
    () => ({ status: 401, body: { detail: 'nope' } }),
    async (stub) => assert.equal((await runCli(['subscribers', 'list'], { env: envFor(stub) })).code, 3),
  ));

test('an API error echoing the key prints it redacted', () =>
  withStub(
    () => ({ status: 400, body: { detail: `bad key ${API_KEY}` } }),
    async (stub) => {
      const result = await runCli(['subscribers', 'list'], { env: envFor(stub) });
      assert.equal(result.code, 5);
      assert.match(result.stderr, /\[redacted\]/);
      assertKeyHidden(result);
    },
  ));

test('a long non-JSON error page echoing the key across the cut never prints part of it', () =>
  withStub(
    () => ({ status: 502, body: `${'x'.repeat(290)}${API_KEY}` }),
    async (stub) => {
      const result = await runCli(['subscribers', 'list'], { env: envFor(stub) });
      assert.equal(result.code, 5);
      assert.ok(!result.stderr.includes(API_KEY.slice(0, 8)));
    },
  ));

test('a connection that breaks mid-answer exits 5', () =>
  withStub(
    () => ({ body: '{"count"', headers: { 'content-length': '500' } }),
    async (stub) => {
      const pending = runCli(['subscribers', 'list'], { env: envFor(stub) });
      await stub.dropAfterRequest();
      const result = await pending;
      assert.equal(result.code, 5);
      assert.match(result.stderr, /connection broke/);
      assertKeyHidden(result);
    },
  ));

test('a next page that is not a URL exits 5', () =>
  withStub(
    () => ({ body: page([{ id: 1 }], '/public/v1.0/subscribers/?offset=1') }),
    async (stub) => {
      const result = await runCli(['subscribers', 'list', '--all'], { env: envFor(stub) });
      assert.equal(result.code, 5);
      assert.match(result.stderr, /not a valid URL/);
    },
  ));

test('two 429s then 200 returns the rows, waiting Retry-After each time', () =>
  withStub(
    (req, count) => (count <= 2 ? { status: 429, headers: { 'retry-after': '3' }, body: { detail: 'slow down' } } : { body: page([{ id: 1 }]) }),
    async (stub) => {
      const sleeps = [];
      const result = await runCli(['subscribers', 'list'], { env: envFor(stub), sleeps });
      assert.equal(result.code, 0);
      assert.deepEqual(JSON.parse(result.stdout).results, [{ id: 1 }]);
      assert.deepEqual(sleeps, [3000, 3000]);
    },
  ));

test('a 429 forever exits 4 after the bounded retries', () =>
  withStub(
    () => ({ status: 429, body: { detail: 'slow down' } }),
    async (stub) => {
      const sleeps = [];
      const result = await runCli(['subscribers', 'list'], { env: envFor(stub), sleeps });
      assert.equal(result.code, 4);
      assert.match(result.stderr, /rate limited/);
      assert.equal(stub.requests.length, MAX_RETRIES + 1);
      assert.deepEqual(sleeps, [1000, 2000, 4000, 8000, 16000]);
    },
  ));

test('retry delay honours seconds and dates, capped at a minute', () => {
  assert.equal(retryDelayMs('0', 3), 0);
  assert.equal(retryDelayMs('7', 0), 7000);
  assert.equal(retryDelayMs('600', 0), 60000);
  assert.equal(retryDelayMs(null, 2), 4000);
  const inTwoSeconds = new Date(Date.now() + 2500).toUTCString();
  assert.ok(retryDelayMs(inTwoSeconds, 0) <= 2500);
});

test('a redirect is not followed with the key', async () => {
  const elsewhere = await stubServer(() => ({ body: page([]) }));
  await withStub(
    () => ({ status: 302, headers: { location: `${elsewhere.baseUrl}subscribers/` }, body: '' }),
    async (stub) => {
      const result = await runCli(['subscribers', 'list'], { env: envFor(stub) });
      assert.equal(result.code, 5);
      assert.equal(elsewhere.requests.length, 0);
    },
  );
  await elsewhere.close();
});

test('a server error exits 5', () =>
  withStub(
    () => ({ status: 500, body: 'boom' }),
    async (stub) => assert.equal((await runCli(['subscribers', 'list'], { env: envFor(stub) })).code, 5),
  ));

test('an unreachable API exits 5 without the key in the message', async () => {
  const stub = await stubServer(() => ({ body: {} }));
  await stub.close();
  const result = await runCli(['subscribers', 'list'], { env: envFor(stub) });
  assert.equal(result.code, 5);
  assertKeyHidden(result);
});

test('a plain-http base URL off this machine is refused before any request', async () => {
  let calls = 0;
  const fetchImpl = async () => (calls += 1);
  const result = await runCli(['subscribers', 'list'], {
    env: { SUBI_API_KEY: API_KEY, SUBI_API_BASE_URL: 'http://api.example.com/public/v1.0/' },
    fetchImpl,
  });
  assert.equal(result.code, 2);
  assert.equal(calls, 0);
  assertKeyHidden(result);
});

test('an overridden base URL warns which host gets the key', () =>
  withStub(
    () => ({ body: page([]) }),
    async (stub) => {
      const result = await runCli(['subscribers', 'list'], { env: envFor(stub) });
      assert.match(result.stderr, /SUBI_API_BASE_URL is set; your API key goes to 127\.0\.0\.1/);
    },
  ));

test('without an override the key goes to the production API over https', async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(String(url));
    return new Response(JSON.stringify(page([])), { status: 200 });
  };
  const result = await runCli(['subscribers', 'list'], { env: { SUBI_API_KEY: API_KEY }, fetchImpl });
  assert.equal(result.code, 0);
  assert.deepEqual(urls, ['https://api.subi.co/public/v1.0/subscribers/']);
  assert.equal(result.stderr, '');
});

function stubBase(req) {
  return `http://${req.headers.host}/public/v1.0/`;
}
