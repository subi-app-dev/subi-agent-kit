import { APPROVAL_NOTE, MCP_CLIENTS } from '../mcp-clients.js';
import { parseOptions } from '../args.js';
import { usageError } from '../errors.js';

const CLIENT_NAMES = Object.keys(MCP_CLIENTS).join(', ');

export function mcpConfig(args) {
  const { values, positionals } = parseOptions(args, { client: { type: 'string' } }, () => `Accepted: --client ${CLIENT_NAMES}.`);
  if (positionals.length) throw usageError(`unexpected argument ${positionals[0]}. Accepted: --client ${CLIENT_NAMES}.`);
  if (values.client === undefined) return { stdout: allClients() };
  if (!Object.hasOwn(MCP_CLIENTS, values.client)) throw usageError(`unknown client ${values.client}. Accepted: ${CLIENT_NAMES}.`);
  const client = MCP_CLIENTS[values.client];
  return { stdout: `${client.snippet}\n`, stderr: `${client.note}\n${APPROVAL_NOTE}\n` };
}

function allClients() {
  const sections = Object.values(MCP_CLIENTS).map(({ title, snippet, note }) => `## ${title}\n${snippet}\n${note}\n`);
  return `${sections.join('\n')}\n${APPROVAL_NOTE}\n`;
}
