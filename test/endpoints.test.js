import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCli } from './helpers.js';
import { RESOURCES, flagFor } from '../src/resources.js';

test('endpoints names both resources, both verbs, mcp-config and every filter', async () => {
  const result = await runCli(['endpoints'], { env: {} });
  assert.equal(result.code, 0);
  const { commands } = JSON.parse(result.stdout);
  const names = commands.map((entry) => entry.command);
  for (const resource of Object.keys(RESOURCES)) {
    assert.ok(names.includes(`subi ${resource} list`));
    assert.ok(names.includes(`subi ${resource} get <id>`));
    const listed = commands.find((entry) => entry.command === `subi ${resource} list`).filters.map((f) => f.flag);
    assert.deepEqual(listed, Object.keys(RESOURCES[resource].filters).map((param) => `--${flagFor(param)}`));
  }
  assert.ok(names.some((name) => name.startsWith('subi mcp-config')));
});

test('help and version need no key', async () => {
  assert.match((await runCli(['--help'], { env: {} })).stdout, /subi subscription-contracts list/);
  assert.match((await runCli(['--version'], { env: {} })).stdout, /^\d+\.\d+\.\d+\n$/);
  assert.equal((await runCli(['nope'], { env: {} })).code, 2);
});
