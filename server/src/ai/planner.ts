// Mshauri planner: one structured-output call to claude-haiku-5-5 at effort low. No tools: the model can't place orders.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { env } from "../env.js";
import { AppError, log } from "../lib/http.js";
import type { RawPlan, Universe } from "./guard.js";

export const MODEL = "claude-haiku-5-5"; // the user's cost choice; do not change without asking

const PlanSchema = z.object({
  language: z.enum(["en", "sw"]),
  summary: z.string(),
  horizon: z.string(),
  risk_level: z.enum(["low", "medium", "high"]),
  first_amount_usd: z.number(),
  monthly_amount_usd: z.number().nullable(),
  allocations: z.array(z.object({ ticker: z.string(), percent: z.number(), rationale: z.string() })),
  risks: z.array(z.string()),
});

/** Stable system prompt (cached): rules, then the universe sorted by ticker so the prefix never changes between users. */
export function systemPrompt(universe: Universe) {
  const list = [...universe].sort(([a], [b]) => a.localeCompare(b)).map(([t, u]) => `${t}: ${u.name}`).join("\n");
  return `You are Mshauri ("adviser" in Swahili), the planning guide inside Halisi, an app where people in Kenya and other countries outside the U.S. buy tokenized U.S. stocks and ETFs from $1.

Your job: turn the user's goal into a simple, diversified starter plan they can study and then approve trade by trade. You explain; you never decide for them.

Rules:
- Education, not financial advice. Never promise or predict returns. Never say a stock "will" go up.
- Use only tickers from the allowed list below. Prefer broad ETFs (SPY, QQQ) for beginners and low-risk goals; add at most a few large companies for higher risk.
- 2 to 5 allocations whose percents sum to 100. One short plain-language rationale each (under 25 words).
- first_amount_usd: what to put in now, taken from the goal (default 10 if none is given). monthly_amount_usd: the recurring amount if the goal mentions one, else null.
- horizon: a short phrase like "3 years". risk_level matches the goal.
- risks: 2 to 4 short, honest risks (prices move, tokenized stocks aren't shares and carry issuer risk, currency moves between KSh and USD, no local investor protection).
- Reply in the user's language: "sw" for Kiswahili, else "en". Set language accordingly. Keep words simple.
- If the goal isn't about saving or investing, still return a cautious beginner plan built on SPY and explain why in the summary.

Allowed tickers:
${list}`;
}

let client: Pick<Anthropic, "messages"> | undefined;
export function setClient(c: Pick<Anthropic, "messages"> | undefined) { client = c; } // tests inject a stub

export async function draftPlan(goal: string, context: string, universe: Universe, requestId: string): Promise<RawPlan> {
  if (!client && !env.ANTHROPIC_API_KEY) throw new AppError(503, "ai_offline", "Mshauri is offline right now. Try again later.");
  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 30_000 });
  let res;
  try {
    res = await client.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      output_config: { effort: "low", format: zodOutputFormat(PlanSchema) },
      system: [{ type: "text", text: systemPrompt(universe), cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: `${context}\n\nMy goal:\n${goal}` }],
    });
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : undefined;
    log({ level: "warn", requestId, ai: "plan", status, cause: (e as Error).name });
    if (e instanceof Anthropic.RateLimitError) throw new AppError(503, "ai_busy", "Mshauri is busy. Try again shortly.");
    throw new AppError(502, "ai_error", "Mshauri hit a problem. Try again.");
  }
  if (res.stop_reason === "refusal") throw new AppError(422, "ai_refused", "I can't help with that one. Try rephrasing your goal.");
  if (!res.parsed_output) throw new AppError(502, "ai_error", "Mshauri hit a problem. Try again.");
  return res.parsed_output;
}
