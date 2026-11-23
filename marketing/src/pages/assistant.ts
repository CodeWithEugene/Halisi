// POST /assistant: the site's "Ask Halisi" guide. Answers only from the site's own text, on the cheap model.
import type { APIRoute } from "astro";
import Anthropic from "@anthropic-ai/sdk";
import { SITE } from "../site";

export const prerender = false;

const raw = import.meta.glob<string>("../../content/en/**/*.md", { eager: true, query: "?raw", import: "default" });
const siteText = Object.values(raw)
  .map((t) => t.replace(/^---[\s\S]*?---\n/, "").replace(/<!--[\s\S]*?-->\n?/g, "").trim())
  .join("\n\n---\n\n");

const RULES = `You are the guide on ${SITE.name}'s website (${SITE.url}). ${SITE.name} lets people outside the US and UK, starting in Kenya, own tokenized U.S. stocks at the real price, with a passkey-signed wallet and a receipt for every trade.
Answer questions about Halisi, tokenized stocks and how to get started, using ONLY the site text below. If the answer is not there, say you don't know and point to ${SITE.email} or WhatsApp ${SITE.phone}.
Rules:
- Education only. Never tell someone what to buy, sell or when; never predict prices. If asked, explain you cannot give personal financial advice and suggest a licensed adviser.
- Halisi is a hackathon prototype, not a licensed investment service. Say so when it matters.
- Reply in the user's language (English or Kiswahili). Keep it short: 2 to 5 sentences or a short list. Plain text, no markdown headings. Link pages as full paths like /real-price.
- Never ask for or accept passwords, recovery codes, card or bank numbers.

<site>
${siteText}
</site>`;

const client = new Anthropic(); // reads ANTHROPIC_API_KEY
const MAX_TURNS = 12, MAX_CHARS = 1000, WINDOW_MS = 60_000, PER_WINDOW = 8;
// shortcut: per-instance memory rate limit, resets on cold start; move to a shared store if abused.
const hits = new Map<string, number[]>();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

type Msg = { role: "user" | "assistant"; content: string };
const valid = (m: unknown): m is Msg =>
  !!m && typeof m === "object" && ((m as Msg).role === "user" || (m as Msg).role === "assistant") &&
  typeof (m as Msg).content === "string" && (m as Msg).content.trim().length > 0 && (m as Msg).content.length <= MAX_CHARS;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || clientAddress || "anon";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_WINDOW) return json({ error: "Too many questions at once. Try again in a minute." }, 429);
  hits.set(ip, [...recent, now]);

  let messages: unknown;
  try { ({ messages } = await request.json()); } catch { return json({ error: "Bad request." }, 400); }
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_TURNS || !messages.every(valid) || messages.at(-1).role !== "user")
    return json({ error: `Keep questions under ${MAX_CHARS} characters.` }, 400);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: "The guide is offline right now." }, 503);

  try {
    const res = await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 700,
      output_config: { effort: "low" },
      system: [{ type: "text", text: RULES, cache_control: { type: "ephemeral" } }],
      messages: (messages as Msg[]).map(({ role, content }) => ({ role, content })),
    } as Anthropic.MessageCreateParamsNonStreaming);
    if (res.stop_reason === "refusal") return json({ reply: "I can't help with that one. Ask me about Halisi, tokenized stocks or getting started." });
    const reply = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("").trim();
    return json({ reply: reply || "Sorry, I have no answer for that." });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "The guide is busy. Try again shortly." }, 503);
    console.error("assistant:", err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
    return json({ error: "The guide hit a problem. Try again." }, 502);
  }
};
