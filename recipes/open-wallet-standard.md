# Recipe: Open Wallet Standard (OWS) / XRPL AI Starter Kit

The Open Wallet Standard gives agents one signing interface across wallets. For discovery, the `ows` filter matches endpoints whose recorded networks include EVM (`eip155:*`), Solana (`solana:*`), or XRPL mainnet (`xrpl:0`).

```bash
curl -s 'https://x402search.com/api/v1/index?wallet=ows&limit=5'
```

Flow:

1. Pick an endpoint from the filtered index.
2. Read the HTTP 402 `accepts` list with an unpaid GET.
3. Choose an `accepts` entry your OWS wallet can sign, and check the USD price against your spend cap.
4. Sign through the OWS signing interface, then retry with the `PAYMENT-SIGNATURE` header.

Always confirm the live `accepts` list. A wallet match in the index is based on recorded networks, not a guarantee that a specific token or scheme is supported.
