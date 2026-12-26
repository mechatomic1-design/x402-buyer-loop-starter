// Hard spend caps enforced in code. Prompts and model instructions are not caps.

export const DEFAULT_MAX_USD_PER_CALL = 0.05;
export const DEFAULT_MAX_PAID_CALLS_PER_RUN = 1;

export class SpendCapError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "SpendCapError";
    this.code = code;
  }
}

export class SpendGuard {
  #paidCalls = 0;
  #spentUsd = 0;

  constructor({
    maxUsdPerCall = DEFAULT_MAX_USD_PER_CALL,
    maxPaidCallsPerRun = DEFAULT_MAX_PAID_CALLS_PER_RUN,
    maxUsdPerRun = maxUsdPerCall * maxPaidCallsPerRun,
  } = {}) {
    if (!(maxUsdPerCall > 0) || !(maxPaidCallsPerRun >= 1) || !(maxUsdPerRun > 0)) {
      throw new SpendCapError("Spend caps must be positive numbers", "BAD_CONFIG");
    }
    this.maxUsdPerCall = maxUsdPerCall;
    this.maxPaidCallsPerRun = maxPaidCallsPerRun;
    this.maxUsdPerRun = maxUsdPerRun;
  }

  get paidCalls() {
    return this.#paidCalls;
  }

  get spentUsd() {
    return this.#spentUsd;
  }

  // Check a quoted price without reserving a paid call.
  checkPrice(priceUsd) {
    if (typeof priceUsd !== "number" || !Number.isFinite(priceUsd) || priceUsd < 0) {
      throw new SpendCapError("Price is missing or unreadable; refusing to pay", "UNKNOWN_PRICE");
    }
    if (priceUsd > this.maxUsdPerCall + 1e-12) {
      throw new SpendCapError(
        `Price $${priceUsd} is above the per-call cap of $${this.maxUsdPerCall}`,
        "OVER_PER_CALL_CAP",
      );
    }
    if (this.#paidCalls >= this.maxPaidCallsPerRun) {
      throw new SpendCapError(
        `Per-run cap reached: ${this.#paidCalls} of ${this.maxPaidCallsPerRun} paid call(s) already used`,
        "OVER_RUN_CALL_CAP",
      );
    }
    if (this.#spentUsd + priceUsd > this.maxUsdPerRun + 1e-12) {
      throw new SpendCapError(
        `Run spend would exceed the per-run cap of $${this.maxUsdPerRun}`,
        "OVER_RUN_USD_CAP",
      );
    }
    return true;
  }

  // Reserve one paid call BEFORE signing. The slot is consumed even if the
  // payment later fails, so a failed paid call is never retried in this run.
  reservePaidCall(priceUsd) {
    this.checkPrice(priceUsd);
    this.#paidCalls += 1;
    this.#spentUsd += priceUsd;
    return { paidCallNumber: this.#paidCalls, reservedUsd: priceUsd };
  }
}

export function guardFromEnv(env = process.env) {
  const perCall = env.MAX_USD_PER_CALL !== undefined ? Number(env.MAX_USD_PER_CALL) : DEFAULT_MAX_USD_PER_CALL;
  const perRun = env.MAX_PAID_CALLS_PER_RUN !== undefined ? Number(env.MAX_PAID_CALLS_PER_RUN) : DEFAULT_MAX_PAID_CALLS_PER_RUN;
  return new SpendGuard({ maxUsdPerCall: perCall, maxPaidCallsPerRun: perRun });
}
