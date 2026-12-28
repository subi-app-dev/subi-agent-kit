# AGENTS.md: using Subi from an agent

Subi is a subscriptions app for Shopify. An agent reaches a store's Subi data two ways.

## 1. Subi's MCP server (read and change, with the merchant's approval)

- URL: `https://api.subi.co/mcp`, streamable HTTP, OAuth. No API key: on first connect Subi
  opens a page in the merchant's Subi admin where they approve the access, area by area.
- Claude Code: `claude mcp add --transport http subi https://api.subi.co/mcp`, or this repo's
  plugin (`claude plugin marketplace add https://github.com/subi-app-dev/subi-agent-kit.git`, `claude plugin install subi@subi`), then
  `/mcp` to sign in.
- Cursor: `{ "mcpServers": { "subi": { "url": "https://api.subi.co/mcp" } } }` in
  `~/.cursor/mcp.json`. Codex: `[mcp_servers.subi]` with `url = "https://api.subi.co/mcp"` in
  `~/.codex/config.toml`, then `codex mcp login subi`.
- `npx @subi-app/cli mcp-config --client <claude-code|cursor|codex|json>` prints these.
- Which tool answers which merchant question: `plugins/subi/skills/subi/SKILL.md`. A tool that
  changes the store is called only after the merchant said yes to the exact change.

## 2. The `subi` CLI (read only, public API)

- `npx @subi-app/cli <command>` (Node 18.3+), key in `SUBI_API_KEY` (Subi admin, Settings > API
  keys). Output is JSON on stdout, errors one line on stderr.
- `subi subscription-contracts list|get <id>`, `subi subscribers list|get <id>`.
- `subi endpoints` prints every command, its API path and every filter as JSON: read it before
  filtering. An unknown filter exits 2 before any request (the API would ignore it and return the
  unfiltered list). So does an empty value or a filter given twice.
- Paging: `--limit` 1-100 (default 15), `--offset`, `--all` (one JSON array of every row).
- Exit codes: 0 ok, 2 usage, 3 key missing or refused / shop lacks the public API, 4 rate limited
  (60 requests/minute per key; the CLI already retried 5 times), 5 other API or network error.
- It never prints the key. Do not echo `SUBI_API_KEY` into logs or files yourself.

## Who has access

The MCP server needs MCP access in the merchant's Subi app, and the CLI needs public API access. A
shop has each through its Subi plan or the "API, webhook & MCP access" add-on. Exit 3 or a missing
MCP tool usually means the shop lacks it: say so to the merchant and point them to Settings > AI
clients (MCP) or Settings > API keys in the Subi admin; do not work around it.
