# Recipe: Binance Agentic Wallet (baw)

Binance's `baw` x402 reference states that x402 payments support BSC, Base, and Solana only. Its preview example marks Arbitrum (`eip155:42161`) as `UNSUPPORTED_NETWORK`. The `binance-baw` filter therefore matches endpoints whose recorded networks include BNB Smart Chain (`eip155:56`), Base (`eip155:8453`), or Solana mainnet.

```bash
curl -s 'https://x402search.com/api/v1/index?wallet=binance-baw&limit=5'
```

Flow:

1. Pick an endpoint from the filtered index and read its HTTP 402 with an unpaid GET.
2. Preview the payment requirements with the wallet:
   ```bash
   baw x402-payment preview --paymentRequirements '<PAYMENT-REQUIRED header or JSON>' --json
   ```
3. Pick a `READY_TO_SIGN` option on BSC, Base, or Solana, and confirm the price is within your spend cap.
4. Sign that option (`baw x402-payment sign --paymentId <id> --selectedIndex <n> --json`) and retry the request with the header named in `paymentHeaderName` (x402 v2: `PAYMENT-SIGNATURE`).

Follow the confirmation rules in Binance's skill documentation before signing.
