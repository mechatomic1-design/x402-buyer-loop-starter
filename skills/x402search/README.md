# x402search

Discover pay-per-call HTTP APIs for AI agents (x402 and MPP endpoints) and run optional read-only
pre-flight checks before paying an endpoint or holding a token: an endpoint trust check, a Solana
SPL / Token-2022 mint risk check, and an XRPL issued-token / issuer risk check.

Discovery starts with free routes (`/api/v1/stats`, `/api/v1/index`). Paid routes cost $0.01
(search, trust check) or $0.03 (Solana and XRPL token checks) per call and are paid only after the
user confirms, through the Binance Agentic Wallet `baw x402-payment` flow.

## Requirements

- `curl`, or any HTTP client that can read response headers.
- Optional: `jq`, to filter the free index locally.
- Paid routes only: Binance Agentic Wallet CLI (`npm install -g @binance/agentic-wallet`), signed in,
  with a stablecoin balance on BSC, Base or Solana (the networks `baw` x402 supports).

## Installation

Copy the `skills/x402search` folder into your agent's skills directory and read `SKILL.md`.

## What the skill does not do

- It does not pay anything without the user's confirmation of the route and price.
- It does not present any endpoint, token or issuer as safe, guaranteed or recommended.
- It does not ask for private keys, seed phrases, API keys or pairing codes.
- It does not include wallet or token contract addresses; payment details are read from the live
  HTTP 402 challenge.

## Scripts

None. The skill only uses `curl` and, for paid routes, `baw` commands.

## Files

- `SKILL.md`: agent instructions and workflow.
- `references/api.md`: routes, parameters, response fields and examples.
- `references/baw-x402-payment.md`: paying a 402 with the Binance Agentic Wallet.
- `LICENSE`: MIT.

## Source

- https://x402search.com/llms.txt
- https://x402search.com/openapi.json
- https://pw-agent-data-api.mechatomic1.workers.dev/llms.txt
- Free MCP server (free index and stats routes only, never pays): https://github.com/mechatomic1-design/x402search-mcp
