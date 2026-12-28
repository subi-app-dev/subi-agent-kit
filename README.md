# Subi agent kit

Tools that let AI agents work with [Subi](https://subi.co), the subscriptions app for Shopify:

- **`@subi-app/cli`**, the `subi` command: a read-only command line over Subi's public API, for
  scripts and for agents that run shell commands.
- **Subi's MCP server** (`https://api.subi.co/mcp`) set up in Claude Code, Cursor or Codex, by a
  Claude Code plugin in this repo or by `subi mcp-config`.
- **`server.json`**, Subi's entry in the official MCP Registry.

Shopify App Store: [Subi Subscriptions & Memberships](https://apps.shopify.com/subi-subscriptions-memberships) ·
Help center: [Connect your AI client to Subi (MCP)](https://help.subi.co/en/articles/16894761-connect-your-ai-client-to-subi-mcp),
[Subi API guide](https://help.subi.co/en/articles/13510461-subi-api-guide-manage-contracts-and-subscriptions) ·
API reference: [api.subi.co/public/v1.0/redoc/](https://api.subi.co/public/v1.0/redoc/) ·
[Build on Subi with AI](https://subi.co/developers/build-with-ai)

## Which shops can use it

Setting up Subi's MCP server needs **MCP access** in the Subi app, and the CLI needs **public API**
access. The Subi admin shows whether a shop has them: **Settings > AI clients (MCP)** for MCP,
**Settings > API keys** for the API.

## The CLI

Node.js 18.3 or newer. No dependencies.

```sh
npx @subi-app/cli --help          # run without installing
npm install -g @subi-app/cli      # or install the `subi` command
```

### Key

Create a key in the Subi admin under **Settings > API keys**, then:

```sh
export SUBI_API_KEY='your key'
```

The key is read from `SUBI_API_KEY` only (a flag would land in your shell history), sent only in
the `X-Api-Key` header to `https://api.subi.co`, and never printed or written to disk.

### Commands

```sh
subi subscription-contracts list --status ACTIVE --limit 5
subi subscription-contracts list --next-billing-date-gte 2027-01-01 --next-billing-date-lte 2027-01-07 --all
subi subscription-contracts list --email jane@example.com
subi subscription-contracts get 123456
subi subscribers list --email gmail.com
subi subscribers get 98765
subi endpoints            # every command, its API path and its filters, as JSON
subi mcp-config           # how to add Subi's MCP server to an AI client
```

`list` prints the API's page as JSON: `count`, `next`, `previous` and `results`. `--limit` (1-100,
default 15) and `--offset` page through it; `--all` follows every page and prints one JSON array
of rows. `get` prints one record. Add `--verbose` to print each request URL on stderr.

### Filters

Every filter the API accepts is a flag, its name in kebab-case (`next_billing_date__gte` is
`--next-billing-date-gte`). A flag the API does not accept is refused before any request: the
API silently ignores an unknown filter and returns the whole list, which would look like a
filtered answer. An empty value (`--email "$UNSET"`) or a filter given twice is refused too, for the
same reason.

| Command | Filters |
|---|---|
| `subscribers list` | `--email`, `--first-name`, `--last-name` (contains, any case), `--state` |
| `subscription-contracts list` | `--status` / `--status-in` (ACTIVE, PAUSED, CANCELLED, EXPIRED, FAILED, DEACTIVATED), `--last-payment-status` / `--last-payment-status-in` (SUCCEEDED, FAILED), `--currency-code` / `--currency-code-in`, `--next-billing-date-gte` / `-lte`, `--created-at-gte` / `-lte`, `--updated-at-gte` / `-lte`, `--billing-policy-interval` / `-in`, `--delivery-policy-interval` / `-in`, `--customer-id`, `--order-id`, `--email` / `--customer-email` (exact, any case) |

`-in` flags take a comma-separated list. `subi endpoints` says what each filter does.

### Rate limit and errors

The API allows 60 requests a minute per key. On HTTP 429 the CLI waits as the API's
`Retry-After` says (or 1, 2, 4, 8, 16 seconds) and retries up to 5 times.

Errors are one line on stderr. Exit codes: `0` ok, `2` usage (unknown command, filter or value),
`3` key missing or refused, or the shop lacks the public API, `4` still rate limited, `5` any
other API or network error.

### What it does not do

It reads subscribers and subscription contracts. The API's write calls (reschedule, skip, pause,
cancel, edit lines) and its other resources are in the
[API reference](https://api.subi.co/public/v1.0/redoc/); this version does not call them.

## Subi's MCP server in an AI client

The MCP server reads and changes a store's subscriptions, plans and analytics with the access the
merchant approves. It needs no API key: the first time a client connects, Subi opens a page in
the Subi admin where the merchant approves the access.

**Claude Code**, as a plugin from this repo (adds the server and a skill that maps merchant
questions to Subi's tools):

```sh
claude plugin marketplace add https://github.com/subi-app-dev/subi-agent-kit.git
claude plugin install subi@subi
```

or the server alone: `claude mcp add --transport http subi https://api.subi.co/mcp`. Then run
`/mcp` in Claude Code and sign in.

**Cursor**: add to `~/.cursor/mcp.json` (or `.cursor/mcp.json` in a project):

```json
{ "mcpServers": { "subi": { "url": "https://api.subi.co/mcp" } } }
```

**Codex**: add to `~/.codex/config.toml`, then run `codex mcp login subi`:

```toml
[mcp_servers.subi]
url = "https://api.subi.co/mcp"
```

`subi mcp-config --client claude-code|cursor|codex|json` prints each of these.

## Support

Questions and problems with the CLI, the plugin or the MCP server: support@subi.co, or the
[help center](https://help.subi.co/en/).

MIT licensed.
