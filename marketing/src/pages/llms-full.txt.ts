// /llms-full.txt: every English page's Markdown in one file, for agents that want the whole site in context.
import type { APIRoute } from "astro";
import { SITE } from "../site";

const raw = import.meta.glob<string>("../../content/en/**/*.md", { eager: true, query: "?raw", import: "default" });

export const GET: APIRoute = () => {
  const docs = Object.entries(raw)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, text]) => {
      const slug = /^slug:\s*(\S+)/m.exec(text)?.[1] ?? path;
      const body = text.replace(/^---[\s\S]*?---\n/, "").replace(/<!--[\s\S]*?-->\n?/g, "").trim();
      return `<page url="${SITE.url}${slug === "/" ? "" : slug}">\n${body}\n</page>`;
    });
  return new Response(`# ${SITE.name}: full site text\n\n${docs.join("\n\n")}\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
