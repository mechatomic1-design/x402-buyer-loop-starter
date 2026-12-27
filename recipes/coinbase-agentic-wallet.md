# Recipe: Coinbase Agentic Wallet

The `coinbase` filter matches endpoints whose recorded networks include Base, other EVM networks (`eip155:*`), or Solana (`solana:*`).

```bash
curl -s 'https://x402search.com/api/v1/index?wallet=coinbase&limit=5'
```

Flow:

1. Pick an endpoint from the filtered index.
2. Read the HTTP 402 `accepts` list with an unpaid GET.
3. Choose an `accepts` entry on a network the Coinbase wallet supports, and check the USD price against your spend cap.
4. Pay with the wallet's x402 flow and retry with the payment header.

See `examples/crewai_mcp_buyer.py` for the released CrewAI `MCPServerAdapter` pattern.
