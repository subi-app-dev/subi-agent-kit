export const MCP_SERVER_URL = 'https://api.subi.co/mcp';
export const MCP_SERVER_NAME = 'subi';

export const MCP_CLIENTS = {
  'claude-code': {
    title: 'Claude Code',
    snippet: `claude mcp add --transport http ${MCP_SERVER_NAME} ${MCP_SERVER_URL}`,
    note: 'Run it in a terminal, then run /mcp in Claude Code and sign in to Subi when it asks.',
  },
  cursor: {
    title: 'Cursor',
    snippet: json({ mcpServers: { [MCP_SERVER_NAME]: { url: MCP_SERVER_URL } } }),
    note: 'Merge it into ~/.cursor/mcp.json (every project) or .cursor/mcp.json (one project), then sign in to Subi when Cursor asks.',
  },
  codex: {
    title: 'Codex',
    snippet: `[mcp_servers.${MCP_SERVER_NAME}]\nurl = "${MCP_SERVER_URL}"`,
    note: `Add it to ~/.codex/config.toml, then run: codex mcp login ${MCP_SERVER_NAME}`,
  },
  json: {
    title: 'Any client that reads mcpServers JSON',
    snippet: json({ mcpServers: { [MCP_SERVER_NAME]: { type: 'http', url: MCP_SERVER_URL } } }),
    note: 'A remote MCP server over streamable HTTP; the client signs in with OAuth.',
  },
};

export const APPROVAL_NOTE =
  'No API key is needed: the first time your client connects, Subi opens a page in your Subi admin where you approve the access.';

function json(value) {
  return JSON.stringify(value, null, 2);
}
