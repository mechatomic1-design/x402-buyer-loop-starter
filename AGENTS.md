# AGENTS.md

Instructions for coding agents and autonomous agents (Codex, Claude Code, Cursor, Goose, and others) using this starter.

## What this repository is

A capped x402 buyer loop: discover a pay-per-call API for free from the x402search.com index, then make at most one paid x402 call under a hard spend cap. The examples stop at the HTTP 402 response and send no payment.

## Rules

1. Discover for free first: `GET https://x402search.com/api/v1/index`. No API key, no payment.
2. Read the live HTTP 402 before paying. Use the `accepts` list you actually receive; do not assume a rail.
3. Enforce spend caps in code (`src/spend-caps.mjs`): at most $0.05 per call and 1 paid call per run, unless the operator sets different caps.
4. Never commit, print, or log wallet private keys or seed phrases. Keep signing keys in the wallet or its policy layer.
5. Do not pay an endpoint that failed verification. Check unfamiliar endpoints with the Endpoint Trust Oracle: `GET https://x402search.com/api/v1/trust-check?url=<https endpoint>` ($0.01).
6. `npm test` and the examples spend nothing. Do not add a signer that pays automatically in tests.

## Discovery filters

- Compatible agent wallet: `GET https://x402search.com/api/v1/index?wallet=<privy|binance-baw|ows|coinbase|stellar-oz>`
- Protocol: `GET https://x402search.com/api/v1/index?protocol=<x402|mpp|dual>`
- Each index item includes `compatible_wallets` and `protocols`, derived from the endpoint's recorded networks and probe evidence.
- Live index stats: `GET https://x402search.com/api/v1/stats`

## Wallet recipes

See `recipes/`:

- `recipes/privy-server-wallets.md`
- `recipes/binance-agentic-wallet.md`
- `recipes/open-wallet-standard.md`
- `recipes/coinbase-agentic-wallet.md`

## Useful paid checks (Overload Studio, x402)

- Stellar RWA and issuer check: `GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/stellar/rwa-check`
- XRPL token and issuer risk check: `GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/xrpl/token-check`
- Solana Token-2022 and SPL mint risk check: `GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/solana/token-check`
- Agent Action & Approval Receipt Notary (zero PII, SHA-256 hash anchored on VeChain Mainnet for $0.05): `GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/vechain/notary?hash=<64-hex SHA-256>&label=agent-receipt`. Hash the approval and action receipt locally and send only the digest.

## More

- Agent instructions for the index: https://x402search.com/AGENTS.md
- MCP server: https://github.com/mechatomic1-design/x402search-mcp
