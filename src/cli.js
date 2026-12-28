import { RESOURCES } from './resources.js';
import { PACKAGE_NAME, VERSION } from './version.js';
import { CliError, EXIT, redact, usageError } from './errors.js';
import { readApiKey, readBaseUrl } from './config.js';
import { createClient } from './client.js';
import { parseListArgs, runList } from './commands/list.js';
import { parseId, runGet } from './commands/get.js';
import { endpoints } from './commands/endpoints.js';
import { mcpConfig } from './commands/mcp-config.js';

export const HELP = `subi ${VERSION} (${PACKAGE_NAME}): read-only command line for the Subi public API.

Usage:
  subi subscribers list [filters] [--limit N] [--offset N] [--all]
  subi subscribers get <id>
  subi subscription-contracts list [filters] [--limit N] [--offset N] [--all]
  subi subscription-contracts get <id>
  subi endpoints            the commands, their API paths and every filter (JSON)
  subi mcp-config [--client claude-code|cursor|codex|json]
  subi --version | --help

Output is JSON on stdout; errors are one line on stderr.
Key: set SUBI_API_KEY to a key from the Subi app, Settings > API keys.
Add --verbose before or after a command to print each request URL on stderr.
Exit codes: 0 ok, 2 usage, 3 key or access refused, 4 rate limited, 5 other API or network error.
`;

export async function run({ argv, env, stdout, stderr, fetchImpl, sleep }) {
  const verbose = argv.includes('--verbose');
  const args = argv.filter((arg) => arg !== '--verbose');
  let apiKey = '';
  try {
    const result = await dispatch(args, {
      env,
      fetchImpl,
      sleep,
      warn: (line) => stderr.write(`${line}\n`),
      log: verbose ? (line) => stderr.write(`${line}\n`) : () => {},
      rememberKey: (key) => (apiKey = key),
    });
    if (result.stdout) stdout.write(result.stdout);
    if (result.stderr) stderr.write(result.stderr);
    return EXIT.ok;
  } catch (error) {
    if (!(error instanceof CliError)) throw error;
    stderr.write(`subi: ${redact(error.message, apiKey).replace(/\s*\n\s*/g, ' ')}\n`);
    return error.exitCode;
  }
}

async function dispatch(args, context) {
  const [command, ...rest] = args;
  if (command === undefined || command === '--help' || command === '-h' || command === 'help') return { stdout: HELP };
  if (command === '--version' || command === '-v') return { stdout: `${VERSION}\n` };
  if (command === 'endpoints') return { stdout: asJson(endpoints()) };
  if (command === 'mcp-config') return mcpConfig(rest);
  if (Object.hasOwn(RESOURCES, command)) return { stdout: asJson(await resourceCommand(command, rest, context)) };
  throw usageError(`unknown command ${command}. Run "subi --help".`);
}

async function resourceCommand(resourceName, args, context) {
  const [verb, ...rest] = args;
  const verbs = { list: [parseListArgs, runList], get: [parseId, runGet] };
  if (!Object.hasOwn(verbs, verb)) throw usageError(`usage: subi ${resourceName} list|get. Run "subi --help".`);
  const [validate, runVerb] = verbs[verb];
  validate(resourceName, rest);
  const apiKey = readApiKey(context.env);
  context.rememberKey(apiKey);
  const baseUrl = readBaseUrl(context.env, context.warn);
  const client = createClient({ apiKey, baseUrl, fetchImpl: context.fetchImpl, sleep: context.sleep, log: context.log });
  return runVerb({ resourceName, args: rest, client, baseUrl });
}

function asJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}
