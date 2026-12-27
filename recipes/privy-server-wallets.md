# Recipe: Privy Server Wallets

Privy server wallets can sign for EVM networks, Solana, and XRPL. Find endpoints whose recorded networks include one of those:

```bash
curl -s 'https://x402search.com/api/v1/index?wallet=privy&limit=5'
```

Flow:

1. Pick an endpoint from the filtered index.
2. Send an unpaid GET and read the HTTP 402 `accepts` list (price, network, asset, payTo).
3. Choose an `accepts` entry on a network your Privy wallet supports, and check the USD price against your spend cap before signing.
4. Sign the x402 payment with the Privy server wallet, then retry the same request with the `PAYMENT-SIGNATURE` header (x402 v2).

This repository does not bundle the Privy SDK. Follow Privy's current server-wallet signing docs for the exact signing call, and keep the Privy app secret outside the repository.
