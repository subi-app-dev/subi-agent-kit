---
name: subi
description: Answer a Shopify merchant's questions about their Subi subscription store (subscriptions, subscribers, failed payments, cancellations, revenue, plans) with the Subi MCP server's tools. Use when the user asks about their subscriptions, subscribers, renewals, churn or MRR in Subi.
---

# Subi

Subi is a subscriptions app for Shopify. The `subi` MCP server (`https://api.subi.co/mcp`) reads
and changes one store's Subi data, with the access the merchant approved in their Subi admin.

## Which tool answers which question

| The merchant asks | Call |
|---|---|
| Show my active subscriptions; subscriptions renewing next week; search by customer, email, product or contract id | `list_subscription_contract` |
| Which subscriptions have a failed last payment | `list_subscription_contracts` with `last_payment_status` |
| Find a subscriber by name, email or phone (and their numeric id) | `list_customers` |
| One subscriber's record | `get_customer` |
| How many subscriptions a subscriber has, and their lifetime spend | `get_subscription_contract_customer_summary` |
| A subscription's next billing date, products, prices, address, payment method | `get_subscription_contract` |
| What charging a subscription's next order today would do | `charge_now_preview_subscription_contract` |
| Which subscriptions need attention (failed payment, paused a long time) | `get_subscription_contract_attention_summary` |
| Whose renewal payment failed in the last days | `get_dunning_failed_payments` |
| Who cancelled a subscription, and when | `get_subscription_contract_events_cancellation` |
| My MRR in one number | `get_analytics_overview_pulse` |
| Revenue and MRR over time | `get_analytics_overview_revenue` |
| New, active and churned subscribers over time | `get_analytics_overview_subscribers` |
| My subscription plans and the products they are on | `list_selling_plan_groups` |

Each tool's own description says what its fields mean and which sibling tool to call instead;
read it before answering.

## Rules

- Find ids first: a subscriber or subscription the merchant names by name or email is looked up
  with `list_customers` or `list_subscription_contract`, never guessed.
- A tool missing from the server's list means the merchant did not grant that area, or their
  Subi plan does not include it. Say so; do not work around it.
- A tool that changes the store (pause, cancel, reschedule, edit) is called only after you have
  told the merchant exactly what will change and they said yes.
- Customer data is personal: quote back only what the merchant asked for.

## Not connected yet?

Add the server with `claude mcp add --transport http subi https://api.subi.co/mcp` (this plugin
already registers it), run `/mcp`, and sign in: Subi opens a page in the merchant's Subi admin
to approve the access. The server needs a Subi plan with MCP access or the
"API, webhook & MCP access" add-on.
