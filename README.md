# x402 buyer-loop starter

Discover live-verified x402 endpoints free on x402search.com, inspect the HTTP 402 challenge, and run one spend-capped paid call across 8 mainnet rails.

Zero API keys, zero accounts, and zero subscriptions. Built as a minimal MIT starter for autonomous agents that need a repeatable discover -> verify -> pay loop with a hard per-call spend cap.

Repository: https://github.com/mechatomic1-design/x402-buyer-loop-starter

The examples in this repository stop at the HTTP 402 response. Running them, and running `npm test`, sends no payment and spends nothing.

x402search.com is independent of x402search.xyz. The npm and PyPI packages named `x402search-mcp` belong to x402search.xyz, not to this project.

## The 3-step loop

1. **Free discovery.** Read the free index at `GET https://x402search.com/api/v1/index`. Do not use `GET https://x402search.com/api/v1/search` for discovery: that route costs $0.01 per call.
2. **Optional trust check.** Before paying an unfamiliar endpoint, `GET https://x402search.com/api/v1/trust-check?url=<https endpoint>` ($0.01, all 8 rails) returns a 0-100 trust score, grade, live latency, HTTP 402 schema validity, rail breakdown and safety warnings. Unsafe or invalid URLs are rejected before the payment challenge, so they are never charged.
3. **One capped paid call.** Send an unpaid GET to the route you selected, read the HTTP 402 `accepts` list, and pay at most once, only if the quoted price is within the $0.05 per-call cap.

Live index snapshot checked 2026-12-28: 1,570 endpoints indexed, 1,499 live-verified HTTP 402. "Live-verified" means a read-only GET returned a parseable HTTP 402. Re-read the live 402 before paying.

## Quick start

Requires Node.js 20 or newer. There are no npm dependencies.

```bash
git clone https://github.com/mechatomic1-design/x402-buyer-loop-starter.git
cd x402-buyer-loop-starter
npm test
node examples/discover-and-probe.mjs permits
node examples/capped-buyer-loop.mjs carrier
```

| File | What it does |
|---|---|
| `examples/discover-and-probe.mjs` | Free discovery, unpaid GET, parses the 402 `accepts` array across all 8 rails, checks the price against `MAX_USD_PER_CALL` (default 0.05). Spends nothing. Targets: `permits`, `carrier`, `proof-of-check`. |
| `examples/capped-buyer-loop.mjs` | Minimal buyer-loop skeleton with hard per-call ($0.05) and per-run (1 paid call) caps in code. No signer is plugged in by default, so it stops before paying. |
| `examples/crewai_mcp_buyer.py` | Released CrewAI pattern using `MCPServerAdapter` and the Coinbase Payments MCP bundle. |
| `examples/elizaos_x402_agent.ts` | `@elizaos/plugin-x402` configuration with explicit spend caps and a compatibility warning. |
| `src/spend-caps.mjs` | `SpendGuard`: the hard caps. |
| `src/x402.mjs` | Reads a 402 body or `PAYMENT-REQUIRED` header and converts each rail's `amount` to USD. |
| `test/starter.test.mjs` | `npm test`. |

Override the defaults with `MAX_USD_PER_CALL` and `MAX_PAID_CALLS_PER_RUN` when running the examples.

The read-only MCP server is a separate source install. It uses only the free index and stats routes, and it never sends a payment.

```bash
git clone https://github.com/mechatomic1-design/x402search-mcp.git
cd x402search-mcp
npm install
npm run build
node dist/index.js
```

Requires Node.js 20 or newer. Tools: `search_x402_apis`, `list_x402_categories`, `get_x402_endpoint`, `get_x402_stats`.

## Supported rails and wallets

As of 2026-12-26, unpaid 402 responses from the Overload Studio routes list eight mainnet rails. The response is x402 version 2, scheme `exact`.

| Rail | Network | Asset | `amount` for $0.05 |
|---|---|---|---|
| Base | `eip155:8453` | USDC | `50000` (6 decimals) |
| Solana | `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp` | USDC | `50000` (6 decimals) |
| Polygon | `eip155:137` | USDC | `50000` (6 decimals) |
| Arbitrum One | `eip155:42161` | USDC | `50000` (6 decimals) |
| Avalanche C-Chain | `eip155:43114` | USDC | `50000` (6 decimals) |
| BNB Smart Chain | `eip155:56` | Binance-Peg USDC | `50000000000000000` (18 decimals) |
| XRPL | `xrpl:0` | RLUSD | `0.05` (decimal token amount) |
| Stellar | `stellar:pubnet` | USDC | `500000` (7 decimals) |

The six EVM and Solana USDC rails settle through the PayAI facilitator. XRPL RLUSD settles through the t54 XRPL facilitator. Stellar USDC settles through the OpenZeppelin facilitator.

SignalCheck (`POST https://signalcheck.overloadstudio.ca/x402/v1/lookup`, $0.005) settles on Base only. The other Overload Studio paid routes accept all 8 rails.

Notes for buyers:

- The `amount` field is not in the same units on every rail. `src/x402.mjs` converts each rail to USD before the cap check. An unknown network is treated as an unreadable price and refused.
- On BNB Smart Chain, Binance-Peg USDC uses Permit2, so a paying agent makes a one-time approval before its first BNB payment.
- Read `accepts` on the 402 you receive. Do not assume a rail that is not listed there.

Compatible agent wallets, filtered on the free index:

| Wallet | Filter | Recipes |
|---|---|---|
| Privy Server Wallets | `wallet=privy` | [recipes/privy-server-wallets.md](recipes/privy-server-wallets.md) |
| Binance Agentic Wallet (`baw`) | `wallet=binance-baw` | [recipes/binance-agentic-wallet.md](recipes/binance-agentic-wallet.md) |
| Open Wallet Standard (OWS) | `wallet=ows` | [recipes/open-wallet-standard.md](recipes/open-wallet-standard.md) |
| Coinbase Agentic Wallet | `wallet=coinbase` | [recipes/coinbase-agentic-wallet.md](recipes/coinbase-agentic-wallet.md) |
| Stellar x402 (OpenZeppelin) | `wallet=stellar-oz` | — |

Protocol filter: `protocol=x402`, `protocol=mpp`, or `protocol=dual` on `https://x402search.com/api/v1/index`. Agent instructions: [AGENTS.md](AGENTS.md).

## Four example calls

These unpaid GETs were checked live on 2026-12-28 and each returned HTTP 402. They spend nothing until a signer pays. One call from each catalog pillar:

```bash
# 1. Endpoint & Contact Trust — Endpoint Trust Oracle, $0.01, 8 rails
curl -i 'https://x402search.com/api/v1/trust-check?url=https%3A%2F%2Fpw-agent-data-api.mechatomic1.workers.dev%2Fapi%2Fv1%2Fglobal-permits%3Fcity%3Dpanama-city'

# 2. Compliance, Entity & Commerce — OFAC sanctions screening, $0.05, 8 rails
curl -i 'https://os-agent-data-api.mechatomic1.workers.dev/api/v1/ofac-sanctions?name=banco%20nacional%20de%20cuba&limit=5'

# 3. On-Chain Risk & Proof — VeChain Mainnet Proof-of-Check, $0.05, 8 rails
curl -i 'https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/vechain/proof-of-check?type=carrier&dot=2979171'

# 4. Physical-World Operations & Hazards — Global Building Permits, $0.05, 8 rails
curl -i 'https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/global-permits?city=panama-city'
```

The built-in examples still target the Physical-World host only: `node examples/discover-and-probe.mjs permits`, `carrier`, or `proof-of-check`.

Related routes, not required for the loop:

- `GET https://os-agent-data-api.mechatomic1.workers.dev/api/v1/domain-intel?domain=example.com` — $0.02, Endpoint & Contact Trust.
- `GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/carrier-trust?dot=2979171` — $0.05, FMCSA Carrier Trust.
- `GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/stellar/rwa-check?asset=USDC` — $0.03, Stellar token/RWA risk.

The APIs validate parameters before they return a 402. Invalid requests (400), unknown routes (404), and upstream failures (502) are not challenged for payment.

## Hard safety defaults

- Per call: reject the payment if the 402 amount is above **$0.05**. `SpendGuard` defaults to `maxUsdPerCall: 0.05`.
- Per run: allow **1 paid call**. Stop after it succeeds or fails. Do not retry a paid call in a loop. A paid-call slot is reserved before signing, so a failed payment still uses up the one call allowed in that run.
- Reject invalid URLs before any payment. The starter pays only a URL selected from the free index, on the expected `https` host. A missing or unreadable price is refused.
- If the 402 lists a price above the cap, stop and return the 402. Do not pay.

## Spend caps

Set both caps in the caller, before any payment is signed. Do not rely on the model to stay inside a budget.

- Per call: reject the payment if the 402 amount is above $0.05 USDC. The example paid routes in this README are $0.05 or less. If you add Provenance ($0.02) or Stellar RWA check ($0.03), keep the per-call cap at the highest price you intend to pay, and no higher.
- Per run: allow one paid call. Stop after it succeeds or fails. Do not retry a paid call in a loop.
- Pay only a URL you selected from the free index, on a host you expect.
- If the 402 lists a price above the cap, stop and return the 402. Do not pay.

`src/spend-caps.mjs` implements these rules. A paid-call slot is reserved before signing, so a failed payment still uses up the one call allowed in that run. A missing or unreadable price is refused.

```js
import { SpendGuard } from "./src/spend-caps.mjs";

const guard = new SpendGuard({ maxUsdPerCall: 0.05, maxPaidCallsPerRun: 1 });
guard.reservePaidCall(priceFromThe402); // throws if over the cap or if a paid call was already used
```

Override the defaults with `MAX_USD_PER_CALL` and `MAX_PAID_CALLS_PER_RUN` when running the examples.

## Plugging in a payment client

`runBuyerLoop` in `examples/capped-buyer-loop.mjs` accepts an optional `payWithX402(url, paymentRequired)` function. It is called at most once per run, only after the caps pass, and its result is not retried. Supply an x402 v2 `exact` client that signs the payment and retries the request once with the `PAYMENT-SIGNATURE` header. Keep wallet keys outside this repository.

## CrewAI

### Released CrewAI: MCPServerAdapter

`CoinbaseAgenticWalletTool` is not in the released `crewai-tools` package. crewAIInc/crewAI pull request #5785, which added it, was closed without being merged. On released CrewAI, wrap the same Coinbase Payments MCP bundle with `MCPServerAdapter`. See `examples/crewai_mcp_buyer.py`.

```bash
pip install "crewai-tools[mcp]"
npx @coinbase/payments-mcp install --client other
```

The installer writes the stdio bundle to `~/.payments-mcp/bundle.js`. First use opens a Coinbase sign-in window.

```python
from pathlib import Path

from crewai import Agent, Crew, Task
from crewai_tools import MCPServerAdapter
from mcp import StdioServerParameters

server = StdioServerParameters(
    command="node",
    args=[str(Path.home() / ".payments-mcp" / "bundle.js")],
)

# Discover for free before the crew runs. This request is not paid.
# GET https://x402search.com/api/v1/index

with MCPServerAdapter(server, connect_timeout=60) as coinbase_tools:
    agent = Agent(
        role="Capped x402 buyer",
        goal="Make at most one paid call, and only if the 402 price is at most 0.05 USDC.",
        backstory=(
            "You already selected a route from the free x402search.com index. "
            "You do not call https://x402search.com/api/v1/search, which costs 0.01 USDC. "
            "You stop if the price is above the cap, and you do not retry a payment."
        ),
        tools=coinbase_tools,
    )
    task = Task(
        description=(
            "Call GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/global-permits?city=panama-city "
            "once. Pay only if the 402 amount is at most 0.05 USDC. Return the JSON."
        ),
        expected_output="The paid JSON response, or a note that the call was refused by the spend cap.",
        agent=agent,
    )
    Crew(agents=[agent], tasks=[task]).kickoff()
```

The prompt is not the spend cap. Enforce the $0.05 per-call limit and the one-call per-run limit in code that inspects the 402 before signing, or in the wallet policy if you have one.

### Unreleased wrapper: CoinbaseAgenticWalletTool

This is the usage from the unmerged pull request. It will fail on current released `crewai-tools` because the class is not exported.

```python
from crewai import Agent, Crew, Task
from crewai_tools import CoinbaseAgenticWalletTool

with CoinbaseAgenticWalletTool() as coinbase_tools:
    agent = Agent(
        role="Capped x402 buyer",
        goal="Make at most one paid call, and only if the 402 price is at most 0.05 USDC.",
        backstory="Use the free x402search.com index for discovery. Do not pay for search.",
        tools=coinbase_tools,
    )
    task = Task(
        description=(
            "Call GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/carrier-trust?dot=2979171 "
            "once, under a 0.05 USDC cap."
        ),
        expected_output="The paid JSON response, or a note that the call was refused by the spend cap.",
        agent=agent,
    )
    Crew(agents=[agent], tasks=[task]).kickoff()
```

## ElizaOS

Buyer actions are in the alpha builds of `@elizaos/plugin-x402`: `2.0.0-alpha.1` (npm tag `latest`) and `2.0.0-alpha.6` (npm tag `next`). Those builds export `x402Plugin` and the action `PAY_FOR_SERVICE`.

The beta build `2.0.3-beta.7` (npm tag `beta`) is seller middleware for protecting plugin routes with `applyPaymentProtection`. It is not a buyer client.

```bash
npm install @elizaos/plugin-x402@2.0.0-alpha.1
```

```typescript
import { x402Plugin } from "@elizaos/plugin-x402";

// Add x402Plugin to the agent's plugins.
// PAY_FOR_SERVICE requests an x402 URL and pays if the plugin decides to pay.
```

See `examples/elizaos_x402_agent.ts`.

Environment variables documented by that build:

| Variable | Role |
|---|---|
| `X402_PRIVATE_KEY` | Wallet private key, hex, 0x-prefixed. Required to pay. |
| `X402_NETWORK` | Network name. Default `base`. This build lists `base`, `base-sepolia`, `ethereum`, `sepolia`. |
| `X402_MAX_PAYMENT_USD` | Max single payment in USD. Default 1. |
| `X402_MAX_TOTAL_USD` | Max total payments in USD. Default 10. |
| `X402_ENABLED` | Set `false` to disable. |

For this loop, set `X402_MAX_PAYMENT_USD=0.05` and `X402_MAX_TOTAL_USD=0.05` before starting the agent. The defaults of $1 and $10 are higher than one call on these routes.

Compatibility warning: in `2.0.0-alpha.1`, the payment client reads `maxAmountRequired`, signs an ERC-2612 Permit, marks the scheme `upto`, and retries with an `X-PAYMENT` header. The live 402 from the routes above is x402 version 2, scheme `exact`, and uses the field `amount`. A successful paid call from this plugin to these routes has not been verified. Test with a capped wallet before relying on it. Until that test passes, use a v2 `exact` client.

Discovery stays free: fetch `https://x402search.com/api/v1/index`, or use the source-install MCP server, before `PAY_FOR_SERVICE`.

## Included skill

This repository includes the MIT-licensed [skills/x402search](skills/x402search/SKILL.md) skill for x402/MPP endpoint discovery and pre-flight checks.
Install it directly from this repo by copying the `skills/x402search` folder into your agent's skills directory.

## License

MIT. See `LICENSE`. Copyright (c) 2026 Overload Studio.
