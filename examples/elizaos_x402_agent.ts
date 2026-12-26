// ElizaOS buyer example for the x402 buyer-loop starter.
//
// COMPATIBILITY WARNING
// Buyer actions exist only in the alpha builds of @elizaos/plugin-x402:
//   2.0.0-alpha.1 (npm tag "latest") and 2.0.0-alpha.6 (npm tag "next").
// Those builds export x402Plugin and the action PAY_FOR_SERVICE.
// The beta build 2.0.3-beta.7 (npm tag "beta") is seller middleware
// (applyPaymentProtection) and has no buyer action.
//
// In 2.0.0-alpha.1 the payment client reads "maxAmountRequired", signs an
// ERC-2612 Permit, labels the scheme "upto", and retries with an "X-PAYMENT"
// header. The live 402 from pw-agent-data-api is x402 version 2, scheme
// "exact", and uses the field "amount". A successful paid call from this
// plugin to these routes has NOT been verified and looks likely to fail.
// Test only with a capped wallet. Until a capped paid test passes, use an
// x402 v2 "exact" client instead.
//
// Install (alpha):
//   npm install @elizaos/plugin-x402@2.0.0-alpha.1
//
// Environment (set outside this repository; never commit a private key):
//   X402_PRIVATE_KEY        wallet private key, required to pay. Keep it in your own secret store.
//   X402_NETWORK            default "base". The alpha lists base, base-sepolia, ethereum, sepolia.
//   X402_MAX_PAYMENT_USD    max single payment in USD. Plugin default is 1. Set 0.05.
//   X402_MAX_TOTAL_USD      max total payments in USD. Plugin default is 10. Set 0.05.
//   X402_ENABLED            set "false" to disable payments.
//
// The plugin caps are a second line of defence. Keep the hard caps in your own
// caller code as well (see src/spend-caps.mjs).

import { x402Plugin } from "@elizaos/plugin-x402";

export const spendCapEnv = {
  X402_MAX_PAYMENT_USD: "0.05", // one call on the $0.05 routes
  X402_MAX_TOTAL_USD: "0.05", // one paid call per run
  X402_NETWORK: "base",
};

export const character = {
  name: "CappedX402Buyer",
  plugins: [x402Plugin],
  settings: {
    ...spendCapEnv,
  },
  system:
    "Discover routes for free from https://x402search.com/api/v1/index. " +
    "Never use https://x402search.com/api/v1/search for discovery; it costs 0.01 USDC. " +
    "Use PAY_FOR_SERVICE at most once per run. Do not retry a payment.",
};

// Example target, found through the free index first:
// GET https://pw-agent-data-api.mechatomic1.workers.dev/api/v1/global-permits?city=panama-city
// Price: $0.05. Live 402: x402 v2, scheme "exact", 8 rails.
