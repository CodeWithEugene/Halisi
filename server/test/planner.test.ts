import "./env.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { draftPlan, MODEL, setClient, systemPrompt } from "../src/ai/planner.js";

const universe = new Map([["SPY", { name: "SPDR S&P 500", badge: "real" as const }], ["AAPL", { name: "Apple", badge: "real" as const }]]);
const stub = (res: object) => {
  const parse = vi.fn(async () => res);
  setClient({ messages: { parse } } as never);
  return parse;
};
afterEach(() => setClient(undefined));

describe("Mshauri planner (stubbed SDK, no live calls)", () => {
  it("calls claude-haiku-5-5 at effort low with a cached, sorted system prompt", async () => {
    const plan = { language: "en", summary: "s", horizon: "1 year", risk_level: "low", first_amount_usd: 10, monthly_amount_usd: null, allocations: [], risks: [] };
    const parse = stub({ stop_reason: "end_turn", parsed_output: plan });
    expect(await draftPlan("save", "ctx", universe, "r1")).toEqual(plan);
    const args = (parse.mock.calls[0] as unknown[])[0] as any;
    expect(args.model).toBe(MODEL);
    expect(MODEL).toBe("claude-haiku-5-5");
    expect(args.output_config.effort).toBe("low");
    expect(args.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(args.tools).toBeUndefined();
    expect(systemPrompt(universe).indexOf("AAPL:")).toBeLessThan(systemPrompt(universe).indexOf("SPY:"));
  });
  it("maps a refusal to a friendly error", async () => {
    stub({ stop_reason: "refusal", parsed_output: null });
    await expect(draftPlan("x", "ctx", universe, "r2")).rejects.toMatchObject({ code: "ai_refused" });
  });
  it("is offline without an API key", async () => {
    await expect(draftPlan("x", "ctx", universe, "r3")).rejects.toMatchObject({ code: "ai_offline", status: 503 });
  });
});
