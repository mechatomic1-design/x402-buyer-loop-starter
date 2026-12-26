// Helpers for reading x402 v2 "Payment Required" responses.
// Nothing in this file signs or sends a payment.

export const INDEX_URL = "https://x402search.com/api/v1/index";
export const STATS_URL = "https://x402search.com/api/v1/stats";
export const PW_API = "https://pw-agent-data-api.mechatomic1.workers.dev";

// The 8 mainnet rails advertised by pw-agent-data-api as of 2026-12-26.
// decimals = how many decimal places the asset uses in the x402 "amount" field.
// XRPL amounts are written as decimal token values (for example "0.05"), not atomic units.
export const RAILS = {
  "eip155:8453": { name: "Base", asset: "USDC", decimals: 6 },
  "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp": { name: "Solana", asset: "USDC", decimals: 6 },
  "eip155:137": { name: "Polygon", asset: "USDC", decimals: 6 },
  "eip155:42161": { name: "Arbitrum One", asset: "USDC", decimals: 6 },
  "eip155:43114": { name: "Avalanche C-Chain", asset: "USDC", decimals: 6 },
  "eip155:56": { name: "BNB Smart Chain", asset: "USDC (Binance-Peg, Permit2)", decimals: 18 },
  "xrpl:0": { name: "XRPL", asset: "RLUSD", decimals: "decimal" },
  "stellar:pubnet": { name: "Stellar", asset: "USDC", decimals: 7 },
};

export const EXPECTED_RAIL_NETWORKS = Object.keys(RAILS);

export function railName(network) {
  return RAILS[network]?.name ?? network;
}

// Convert one accepts[] entry to a USD price. Returns null when the network is
// unknown or the amount cannot be parsed, so callers can fail closed.
export function acceptPriceUsd(accept) {
  const rail = RAILS[accept?.network];
  if (!rail) return null;
  const raw = String(accept.amount ?? accept.maxAmountRequired ?? "").trim();
  if (raw === "") return null;

  if (rail.decimals === "decimal" || raw.includes(".")) {
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (!/^\d+$/.test(raw)) return null;
  const decimals = rail.decimals;
  const units = BigInt(raw);
  const scale = 10n ** BigInt(decimals);
  const whole = units / scale;
  const frac = units % scale;
  return Number(whole) + Number(frac) / Number(scale);
}

// Read the payment requirements from a 402 response: prefer the JSON body,
// fall back to the base64 PAYMENT-REQUIRED header.
export async function readPaymentRequired(response) {
  const text = await response.text();
  try {
    const body = JSON.parse(text);
    if (Array.isArray(body?.accepts)) return body;
  } catch {
    // fall through to the header
  }
  const header = response.headers.get("payment-required");
  if (header) {
    const decoded = JSON.parse(Buffer.from(header, "base64").toString("utf8"));
    if (Array.isArray(decoded?.accepts)) return decoded;
  }
  throw new Error("402 response did not contain a parseable accepts array");
}

// Unpaid GET. Never attaches PAYMENT-SIGNATURE or X-PAYMENT.
export async function unpaidGet(url, { timeoutMs = 30000 } = {}) {
  return fetch(url, {
    method: "GET",
    headers: { accept: "application/json", "user-agent": "x402-buyer-loop-starter/0.1 (unpaid probe)" },
    redirect: "manual",
    signal: AbortSignal.timeout(timeoutMs),
  });
}

// Summarize a parsed 402: one row per rail with its USD price.
export function summarizeAccepts(paymentRequired) {
  return (paymentRequired.accepts ?? []).map((accept) => ({
    network: accept.network,
    rail: railName(accept.network),
    asset: RAILS[accept.network]?.asset ?? accept.asset,
    scheme: accept.scheme,
    amount: accept.amount ?? accept.maxAmountRequired,
    priceUsd: acceptPriceUsd(accept),
  }));
}
