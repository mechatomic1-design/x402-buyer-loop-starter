#!/usr/bin/env node
// Minimal capped buyer loop.
//
//   1. Discover a route for free from https://x402search.com/api/v1/index
//   2. Send an unpaid GET and read the HTTP 402
//   3. Enforce hard caps in code: $0.05 per call, 1 paid call per run
//   4. Pay at most once, with no retry, and only if a payment signer is plugged in
//
// By default there is NO signer, so this script stops at step 3 and spends nothing.
// To pay for real, pass your own x402 v2 "exact" client as payWithX402 (see below).
// Never put a private key in this repository.
//
// Usage:
//   node examples/capped-buyer-loop.mjs [permits|carrier|proof-of-check]

import {
  INDEX_URL,
  PW_API,
  readPaymentRequired,
  summarizeAccepts,
  unpaidGet,
} from "../src/x402.mjs";
import { SpendGuard, guardFromEnv } from "../src/spend-caps.mjs";

const TARGETS = {
  permits: "/api/v1/global-permits",
  carrier: "/api/v1/carrier-trust",
  "proof-of-check": "/api/v1/vechain/proof-of-check",
};

const ALLOWED_HOSTS = new Set([new URL(PW_API).host]);

/**
 * Run one capped buyer loop.
 *
 * @param {object} options
 * @param {string} options.targetPath   Path on the expected host, chosen from the free index.
 * @param {SpendGuard} options.guard    Hard spend caps.
 * @param {(url: string, paymentRequired: object) => Promise<Response>} [options.payWithX402]
 *        Optional signer. Called at most once per run. It must sign an x402 v2
 *        "exact" payment and retry the request once with PAYMENT-SIGNATURE.
 */
export async function runBuyerLoop({ targetPath, guard, payWithX402 = null }) {
  // 1. Free discovery.
  const indexResponse = await fetch(INDEX_URL, { headers: { accept: "application/json" } });
  if (indexResponse.status !== 200) throw new Error(`Index returned HTTP ${indexResponse.status}`);
  const index = await indexResponse.json();
  const entry = (index.endpoints ?? []).find((item) => {
    try {
      const url = new URL(item.url);
      return ALLOWED_HOSTS.has(url.host) && url.pathname === targetPath;
    } catch {
      return false;
    }
  });
  if (!entry) return { status: "not_found", paid: false };

  const url = new URL(entry.url);
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.has(url.host)) {
    return { status: "host_not_allowed", paid: false, url: entry.url };
  }

  // 2. Unpaid GET.
  const probe = await unpaidGet(url.href);
  if (probe.status === 200) {
    // Free response. Nothing to pay.
    return { status: "free", paid: false, url: url.href, body: await probe.json() };
  }
  if (probe.status !== 402) {
    // 400, 404 and 502 are not payment challenges. Do not pay, do not retry.
    return { status: "not_payable", paid: false, url: url.href, httpStatus: probe.status };
  }
  const paymentRequired = await readPaymentRequired(probe);
  const rails = summarizeAccepts(paymentRequired);

  // 3. Hard caps, checked in code against every rail and the quoted price.
  const prices = rails.map((rail) => rail.priceUsd);
  if (paymentRequired.price?.usd !== undefined) prices.push(Number(paymentRequired.price.usd));
  const highest = prices.some((p) => p === null || !Number.isFinite(p)) ? null : Math.max(...prices);
  try {
    guard.checkPrice(highest);
  } catch (error) {
    return { status: "refused_by_spend_cap", paid: false, url: url.href, reason: error.message, code: error.code, rails };
  }

  if (typeof payWithX402 !== "function") {
    return { status: "ready_to_pay_no_signer", paid: false, url: url.href, priceUsd: highest, rails };
  }

  // 4. Reserve the single paid call BEFORE signing, then pay exactly once. No retry loop.
  guard.reservePaidCall(highest);
  let paidResponse;
  try {
    paidResponse = await payWithX402(url.href, paymentRequired);
  } catch (error) {
    return { status: "payment_failed_no_retry", paid: false, url: url.href, reason: String(error?.message ?? error), rails };
  }
  if (paidResponse.status !== 200) {
    return { status: "payment_not_settled_no_retry", paid: false, url: url.href, httpStatus: paidResponse.status, rails };
  }
  return { status: "paid", paid: true, url: url.href, priceUsd: highest, body: await paidResponse.json(), rails };
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const key = process.argv[2] ?? "permits";
  const targetPath = TARGETS[key];
  if (!targetPath) {
    console.error(`Unknown target "${key}". Choose one of: ${Object.keys(TARGETS).join(", ")}`);
    process.exit(2);
  }
  const guard = guardFromEnv();
  console.log(`Caps: $${guard.maxUsdPerCall} per call, ${guard.maxPaidCallsPerRun} paid call(s) per run`);

  // No signer is wired in by default, so this run cannot spend money.
  const result = await runBuyerLoop({ targetPath, guard, payWithX402: null });

  console.log(`Target: ${result.url ?? targetPath}`);
  console.log(`Status: ${result.status}`);
  if (result.priceUsd !== undefined) console.log(`Price:  $${result.priceUsd}`);
  if (result.reason) console.log(`Reason: ${result.reason}`);
  if (result.rails) {
    console.log(`Rails (${result.rails.length}):`);
    for (const rail of result.rails) {
      console.log(`  - ${rail.rail} (${rail.network}) ${rail.priceUsd === null ? "unreadable" : "$" + rail.priceUsd}`);
    }
  }
  console.log(`Paid calls used this run: ${guard.paidCalls}. Money spent: $${guard.spentUsd}.`);
}
