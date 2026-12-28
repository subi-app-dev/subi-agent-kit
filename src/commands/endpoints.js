import { DOCUMENTATION_URL, RESOURCES, flagFor } from '../resources.js';
import { MCP_CLIENTS, MCP_SERVER_URL } from '../mcp-clients.js';

export function endpoints() {
  return {
    note: "The commands of this CLI, not the whole Subi public API: the API's write calls and other resources are in its documentation.",
    documentation: DOCUMENTATION_URL,
    commands: [...Object.entries(RESOURCES).flatMap(([name, resource]) => resourceCommands(name, resource)), mcpCommand()],
  };
}

function resourceCommands(name, resource) {
  return [
    {
      command: `subi ${name} list`,
      method: 'GET',
      path: `/public/v1.0/${resource.path}`,
      filters: Object.entries(resource.filters).map(([param, description]) => ({ flag: `--${flagFor(param)}`, param, description })),
      paging: ['--limit (1-100, default 15)', '--offset', '--all (follow every page, print one array)'],
    },
    { command: `subi ${name} get <id>`, method: 'GET', path: `/public/v1.0/${resource.path}{id}/` },
  ];
}

function mcpCommand() {
  return {
    command: `subi mcp-config [--client ${Object.keys(MCP_CLIENTS).join('|')}]`,
    server: MCP_SERVER_URL,
    description: "Prints how to add Subi's MCP server to an AI client. Sends no request.",
  };
}
