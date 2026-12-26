// npm test
// Offline checks for the spend-cap guard, plus live read-only checks.
// Live checks send no payment and no payment header. Nothing here spends money.

import { test } from "node:test";
import assert from "node:assert/strict";

import { SpendGuard, SpendCapError } from "../src/spend-caps.mjs";
import {
  EXPECTED_RAIL_NETWORKS,
  INDEX_URL,
  PW_API,
  acceptPriceUsd,
  railName,
  readPaymentRequired,
  summarizeAccepts,
  unpaidGet,
} from "../src/x402.mjs";
import { runBuyerLoop } from "../examples/capped-buyer-loop.mjs";

test("spend cap accepts a $0.05 price and rejects anything above $0.05", () => {
  const guard = new SpendGuard({ maxUsdPerCall: 0.05, maxPaidCallsPerRun: 1 });
  assert.equal(guard.checkPrice(0.05), true);
  assert.equal(guard.checkPrice(0.03), true);
  assert.throws(() => guard.checkPrice(0.050001), (e) => e instanceof SpendCapError && e.code === "OVER_PER_CALL_CAP");
  assert.throws(() => guard.checkPrice(0.06), (e) => e.code === "OVER_PER_CALL_CAP");
  assert.throws(() => guard.checkPrice(1), (e) => e.code === "OVER_PER_CALL_CAP");
});

test("spend cap fails closed on a missing or unreadable price", () => {
  const guard = new SpendGuard();
  for (const bad of [null, undefined, NaN, "0.05", -0.01]) {
    assert.throws(() => guard.checkPrice(bad), (e) => e.code === "UNKNOWN_PRICE");
  }
});

test("per-run cap rejects a 2nd paid call in the same run", () => {
  const guard = new SpendGuard({ maxUsdPerCall: 0.05, maxPaidCallsPerRun: 1 });
  const first = guard.reservePaidCall(0.05);
  assert.equal(first.paidCallNumber, 1);
  assert.throws(() => guard.reservePaidCall(0.05), (e) => e.code === "OVER_RUN_CALL_CAP");
  assert.throws(() => guard.checkPrice(0.02), (e) => e.code === "OVER_RUN_CALL_CAP");
  assert.equal(guard.paidCalls, 1);
});

test("a new run gets a fresh guard", () => {
  const next = new SpendGuard();
  assert.equal(next.reservePaidCall(0.05).paidCallNumber, 1);
});

test("rail prices are parsed correctly across decimal formats", () => {
  assert.equal(acceptPriceUsd({ network: "eip155:8453", amount: "50000" }), 0.05);
  assert.equal(acceptPriceUsd({ network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp", amount: "50000" }), 0.05);
  assert.equal(acceptPriceUsd({ network: "eip155:56", amount: "50000000000000000" }), 0.05);
  assert.equal(acceptPriceUsd({ network: "xrpl:0", amount: "0.05" }), 0.05);
  assert.equal(acceptPriceUsd({ network: "stellar:pubnet", amount: "500000" }), 0.05);
  assert.equal(acceptPriceUsd({ network: "eip155:1", amount: "50000" }), null);
});

test("live free discovery: GET https://x402search.com/api/v1/index returns HTTP 200", async () => {
  const response = await fetch(INDEX_URL, { headers: { accept: "application/json" } });
  assert.equal(response.status, 200);
  const index = await response.json();
  assert.ok(Array.isArray(index.endpoints) && index.endpoints.length > 0);
  const own = index.endpoints.filter((e) => typeof e.url === "string" && e.url.startsWith(PW_API));
  const paths = own.map((e) => new URL(e.url).pathname);
  for (const path of ["/api/v1/global-permits", "/api/v1/carrier-trust", "/api/v1/vechain/proof-of-check"]) {
    assert.ok(paths.includes(path), `index lists ${path}`);
  }
  console.log(`    index: ${index.endpoints.length} endpoints, snapshot ${index.generated_at}`);
});

for (const [label, path] of [
  ["Global Building Permits", "/api/v1/global-permits?city=panama-city"],
  ["FMCSA Carrier Trust", "/api/v1/carrier-trust?dot=2979171"],
  ["VeChain Proof-of-Check", "/api/v1/vechain/proof-of-check?type=carrier&dot=2979171"],
]) {
  test(`live unpaid probe: ${label} returns HTTP 402 with all 8 rails (zero spend)`, async () => {
    const response = await unpaidGet(PW_API + path);
    assert.equal(response.status, 402);
    const paymentRequired = await readPaymentRequired(response);
    assert.equal(paymentRequired.x402Version, 2);
    const rows = summarizeAccepts(paymentRequired);
    const networks = rows.map((r) => r.network);
    for (const network of EXPECTED_RAIL_NETWORKS) {
      assert.ok(networks.includes(network), `402 lists ${railName(network)} (${network})`);
    }
    assert.equal(new Set(networks).size >= 8, true);
    for (const row of rows) {
      assert.equal(row.scheme, "exact", `${row.rail} uses scheme exact`);
      assert.equal(row.priceUsd, 0.05, `${row.rail} price parses to $0.05`);
    }
    console.log(`    ${label}: HTTP 402, ${rows.length} accepts: ${rows.map((r) => `${r.rail}=${r.network} $${r.priceUsd}`).join("; ")}`);
  });
}

test("buyer loop stops before paying when no signer is plugged in (zero spend)", async () => {
  const guard = new SpendGuard({ maxUsdPerCall: 0.05, maxPaidCallsPerRun: 1 });
  const result = await runBuyerLoop({ targetPath: "/api/v1/global-permits", guard, payWithX402: null });
  assert.equal(result.status, "ready_to_pay_no_signer");
  assert.equal(result.paid, false);
  assert.equal(result.priceUsd, 0.05);
  assert.equal(guard.paidCalls, 0);
});

test("buyer loop refuses in code when the live price is above the cap, and never calls the signer", async () => {
  let signerCalls = 0;
  const guard = new SpendGuard({ maxUsdPerCall: 0.01, maxPaidCallsPerRun: 1 });
  const result = await runBuyerLoop({
    targetPath: "/api/v1/carrier-trust",
    guard,
    payWithX402: async () => {
      signerCalls += 1;
      throw new Error("signer must not be called");
    },
  });
  assert.equal(result.status, "refused_by_spend_cap");
  assert.equal(result.code, "OVER_PER_CALL_CAP");
  assert.equal(signerCalls, 0);
});

test("buyer loop calls a signer at most once and never retries a failed paid call", async () => {
  // Fake signer: returns a failure. It does not touch a wallet or the network.
  let signerCalls = 0;
  const guard = new SpendGuard({ maxUsdPerCall: 0.05, maxPaidCallsPerRun: 1 });
  const failingSigner = async () => {
    signerCalls += 1;
    return new Response("{}", { status: 402 });
  };
  const first = await runBuyerLoop({ targetPath: "/api/v1/vechain/proof-of-check", guard, payWithX402: failingSigner });
  assert.equal(first.status, "payment_not_settled_no_retry");
  assert.equal(signerCalls, 1);

  const second = await runBuyerLoop({ targetPath: "/api/v1/vechain/proof-of-check", guard, payWithX402: failingSigner });
  assert.equal(second.status, "refused_by_spend_cap");
  assert.equal(second.code, "OVER_RUN_CALL_CAP");
  assert.equal(signerCalls, 1, "second paid call in the same run is refused before signing");
});
