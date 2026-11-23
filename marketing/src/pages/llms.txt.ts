// /llms.txt: a curated, agent-readable index of the site (generated from content frontmatter).
import type { APIRoute } from "astro";
import { SITE } from "../site";

type Page = { frontmatter: Record<string, any> };
const pages = Object.values(import.meta.glob<Page>("../../content/en/**/*.md", { eager: true }))
  .map((m) => m.frontmatter)
  .filter((f) => f.slug && !String(f.status ?? "").startsWith("DRAFT"));

const group = (prefix: string) => pages.filter((f) => (prefix === "/" ? !f.slug.startsWith("/learn") && !f.slug.startsWith("/legal") && !f.slug.startsWith("/developers") && f.slug !== "/agents" : f.slug.startsWith(prefix)));
const line = (f: Record<string, any>) => `- [${String(f.title).split(" · ")[0]}](${SITE.url}${f.slug === "/" ? "" : f.slug}): ${f.description ?? ""}`;

export const GET: APIRoute = () => {
  const body = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.tagline} Halisi is an Android and web app (prototype, Nov 2026) for buying tokenized U.S. stocks from $1 with a passkey-secured self-custody wallet, built on the True Markets Gateway API in ${SITE.city}.`,
    "",
    "Key facts: tokenized stocks are not shares; Halisi never holds user funds or keys; every trade is approved with the user's passkey; agents and API keys can propose orders but never execute them. Contact: " + `${SITE.email}, ${SITE.phone}.`,
    "",
    "## Product", ...group("/").map(line), "",
    "## Learn", ...group("/learn").map(line), "",
    "## Developers and AI agents", ...pages.filter((f) => f.slug.startsWith("/developers") || f.slug === "/agents").map(line),
    `- [OpenAPI spec](${SITE.url}/api/v1/openapi.json): Halisi Developer API v1`,
    `- [MCP server](${SITE.url}/api/mcp): Streamable HTTP endpoint for Claude, ChatGPT and Cursor`,
    "",
    "## Optional", `- [Full text of all pages](${SITE.url}/llms-full.txt)`, ...group("/legal").map(line), "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
