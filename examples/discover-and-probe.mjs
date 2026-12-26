#!/usr/bin/env node
// Discover a route for free from the x402search.com index, probe it with an
// unpaid GET, parse the HTTP 402 accepts array, and check the price against a
// hard per-call cap. This script never pays and never sends a payment header.
//
// Usage:
//   node examples/discover-and-probe.mjs                 # permits (default)
//   node examples/discover-and-probe.mjs carrier
//   node examples/discover-and-probe.mjs proof-of-check
//   MAX_USD_PER_CALL=0.05 node examples/discover-and-probe.mjs permits

import {
  EXPECTED_RAIL_NETWORKS,
  INDEX_URL,
  PW_API,
  readPaymentRequired,
  summarizeAccepts,
  unpaidGet,
} from "../src/x402.mjs";
import { guardFromEnv } from "../src/spend-caps.mjs";

const TARGETS = {
  permits: { path: "/api/v1/global-permits", label: "Global Building Permits" },
  carrier: { path: "/api/v1/carrier-trust", label: "FMCSA Carrier Trust" },
  "proof-of-check": { path: "/api/v1/vechain/proof-of-check", label: "VeChain Mainnet Proof-of-Check" },
};

const targetKey = process.argv[2] ?? "permits";
const target = TARGETS[targetKey];
if (!target) {
  console.error(`Unknown target "${targetKey}". Choose one of: ${Object.keys(TARGETS).join(", ")}`);
  process.exit(2);
}

const guard = guardFromEnv();
const allowedHost = new URL(PW_API).host;

// Step 1: free discovery. /api/v1/index is free. /api/v1/search costs $0.01 and is not used.
console.log(`1. Free discovery: GET ${INDEX_URL}`);
const indexResponse = await fetch(INDEX_URL, { headers: { accept: "application/json" } });
if (indexResponse.status !== 200) {
  console.error(`Index returned HTTP ${indexResponse.status}`);
  process.exit(1);
}
const index = await indexResponse.json();
const endpoints = Array.isArray(index.endpoints) ? index.endpoints : [];
console.log(`   index snapshot ${index.generated_at}: ${endpoints.length} endpoints listed`);

const match = endpoints.find((entry) => {
  try {
    const url = new URL(entry.url);
    return url.host === allowedHost && url.pathname === target.path;
  } catch {
    return false;
  }
});

if (!match) {
  console.error(`   ${target.label} was not found in the free index`);
  process.exit(1);
}
console.log(`   found: ${match.name}`);
console.log(`   url:   ${match.url}`);
console.log(`   index price: $${match.price_usdc}  live-verified: ${match.verified_402}`);

// Only probe a URL on the host we expect.
const probeUrl = new URL(match.url);
if (probeUrl.protocol !== "https:" || probeUrl.host !== allowedHost) {
  console.error("   Refusing to probe a URL outside the expected host");
  process.exit(1);
}

// Step 2: unpaid probe. No payment header, so the server answers 402 and nothing is charged.
console.log(`\n2. Unpaid probe: GET ${probeUrl.href}`);
const probe = await unpaidGet(probeUrl.href);
console.log(`   HTTP ${probe.status}`);
if (probe.status !== 402) {
  console.error("   Expected HTTP 402 Payment Required");
  process.exit(1);
}

const paymentRequired = await readPaymentRequired(probe);
const rows = summarizeAccepts(paymentRequired);
console.log(`   x402 version: ${paymentRequired.x402Version}`);
console.log(`   accepts: ${rows.length} rail(s)`);
for (const row of rows) {
  const price = row.priceUsd === null ? "unreadable" : `$${row.priceUsd}`;
  console.log(`   - ${row.rail.padEnd(18)} ${row.network.padEnd(42)} ${row.scheme.padEnd(6)} amount=${String(row.amount).padEnd(18)} ${price}  ${row.asset}`);
}

const present = new Set(rows.map((row) => row.network));
const missing = EXPECTED_RAIL_NETWORKS.filter((network) => !present.has(network));
console.log(`   expected 8 rails present: ${missing.length === 0 ? "yes" : "no (missing " + missing.join(", ") + ")"}`);

// Step 3: spend-cap check in code, before anything could be signed.
console.log(`\n3. Spend-cap check (MAX_USD_PER_CALL=$${guard.maxUsdPerCall})`);
let withinCap = rows.length > 0;
for (const row of rows) {
  try {
    guard.checkPrice(row.priceUsd);
  } catch (error) {
    withinCap = false;
    console.log(`   REJECT ${row.rail}: ${error.message}`);
  }
}
if (paymentRequired.price?.usd !== undefined) {
  try {
    guard.checkPrice(Number(paymentRequired.price.usd));
  } catch (error) {
    withinCap = false;
    console.log(`   REJECT quoted price: ${error.message}`);
  }
}

if (!withinCap) {
  console.log("   Result: price is above the cap or unreadable. Stop. Do not pay.");
  process.exit(1);
}
console.log("   Result: every listed rail is within the per-call cap.");
console.log("\nNo payment was signed or sent. This example stops at the 402.");
