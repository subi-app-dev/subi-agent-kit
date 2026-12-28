import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MCP_SERVER_URL } from '../src/mcp-clients.js';

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const pkg = read('package.json');

test('server.json names the remote MCP server under the subi.co namespace', () => {
  const server = read('server.json');
  assert.match(server.$schema, /\/schemas\/2025-12-11\/server\.schema\.json$/);
  assert.equal(server.name, 'co.subi/subi');
  assert.ok(server.description.length >= 1 && server.description.length <= 100);
  assert.equal(server.version, pkg.version);
  assert.deepEqual(server.remotes, [{ type: 'streamable-http', url: MCP_SERVER_URL }]);
});

test('the marketplace lists the plugin whose MCP config is the same server', () => {
  const marketplace = read('.claude-plugin/marketplace.json');
  const plugin = read('plugins/subi/.claude-plugin/plugin.json');
  const mcp = read('plugins/subi/.mcp.json');
  assert.deepEqual(marketplace.plugins.map((entry) => [entry.name, entry.source]), [['subi', './plugins/subi']]);
  assert.equal(plugin.name, 'subi');
  assert.equal(plugin.version, pkg.version);
  assert.deepEqual(mcp.mcpServers.subi, { type: 'http', url: MCP_SERVER_URL });
});

test('the package ships only the CLI, README and LICENSE', () => {
  const [packed] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json'], { encoding: 'utf8' }));
  const files = packed.files.map((file) => file.path).sort();
  const outside = files.filter((path) => !/^(bin|src)\//.test(path) && !['README.md', 'LICENSE', 'package.json'].includes(path));
  assert.deepEqual(outside, []);
  assert.ok(files.includes('bin/subi.js'));
  assert.ok(files.includes('README.md'));
  assert.ok(files.includes('LICENSE'));
});

test('package.json has no runtime dependencies and declares the subi command', () => {
  assert.equal(pkg.dependencies, undefined);
  assert.deepEqual(pkg.bin, { subi: 'bin/subi.js' });
  assert.equal(pkg.engines.node, '>=18.3');
});
