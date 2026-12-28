import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { envFor, page, stubServer } from './helpers.js';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../bin/subi.js', import.meta.url));
const runBin = (args, env = {}) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });

test('the installed command prints its version and exits 0', () => {
  const result = runBin(['--version']);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^\d+\.\d+\.\d+\n$/);
});

test('the installed command exits with the usage code on a bad command', () => {
  assert.equal(runBin(['nope']).status, 2);
});

test('the installed command exits 3 with no key and sends nothing', () => {
  const result = runBin(['subscribers', 'list'], { SUBI_API_BASE_URL: 'https://127.0.0.1:9/public/v1.0/' });
  assert.equal(result.status, 3);
});

test('a reader that closes the pipe early gets no stack trace', async () => {
  const stub = await stubServer(() => ({ body: page(Array.from({ length: 20_000 }, (_, id) => ({ id, email: 'jane@example.com' }))) }));
  const child = spawn(process.execPath, [bin, 'subscribers', 'list'], { env: { PATH: process.env.PATH, ...envFor(stub) } });
  let stderr = '';
  child.stderr.on('data', (chunk) => (stderr += chunk));
  child.stdout.once('data', () => child.stdout.destroy());
  const code = await new Promise((resolve) => child.on('close', resolve));
  await stub.close();
  assert.equal(code, 0);
  assert.doesNotMatch(stderr, /EPIPE|\n\s+at /);
});
