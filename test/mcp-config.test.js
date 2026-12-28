import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCli } from './helpers.js';

const noFetch = async () => assert.fail('mcp-config must send no request');

test('claude-code prints the panel command exactly', async () => {
  const result = await runCli(['mcp-config', '--client', 'claude-code'], { fetchImpl: noFetch });
  assert.equal(result.code, 0);
  assert.equal(result.stdout, 'claude mcp add --transport http subi https://api.subi.co/mcp\n');
});

test('cursor prints mcp.json with the server url', async () => {
  const result = await runCli(['mcp-config', '--client', 'cursor']);
  assert.deepEqual(JSON.parse(result.stdout), { mcpServers: { subi: { url: 'https://api.subi.co/mcp' } } });
  assert.match(result.stderr, /~\/\.cursor\/mcp\.json/);
});

test('codex prints the config.toml table and the login step', async () => {
  const result = await runCli(['mcp-config', '--client', 'codex']);
  assert.equal(result.stdout, '[mcp_servers.subi]\nurl = "https://api.subi.co/mcp"\n');
  assert.match(result.stderr, /codex mcp login subi/);
});

test('json prints a typed http server', async () => {
  const result = await runCli(['mcp-config', '--client', 'json']);
  assert.deepEqual(JSON.parse(result.stdout), { mcpServers: { subi: { type: 'http', url: 'https://api.subi.co/mcp' } } });
});

test('without --client every client is printed, with the approval note and no key', async () => {
  const result = await runCli(['mcp-config'], { env: {} });
  assert.equal(result.code, 0);
  for (const title of ['Claude Code', 'Cursor', 'Codex']) assert.ok(result.stdout.includes(`## ${title}`));
  assert.match(result.stdout, /No API key is needed/);
});

test('an unknown client exits 2 naming the accepted ones', async () => {
  for (const name of ['vim', 'toString']) {
    const result = await runCli(['mcp-config', '--client', name]);
    assert.equal(result.code, 2);
    assert.match(result.stderr, /claude-code, cursor, codex, json/);
  }
});
