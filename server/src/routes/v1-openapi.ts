// Hand-written OpenAPI 3.1 for the public v1 endpoints (small enough that a generator isn't worth a dependency).
const ok = (description: string) => ({ "200": { description, content: { "application/json": { schema: { type: "object" } } } } });
const ticker = [{ name: "ticker", in: "path", required: true, schema: { type: "string", example: "AAPL" } }];

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "Halisi Developer API", version: "1.0.0",
    description: "Public real-price data for tokenized U.S. stocks and verifiable Halisi receipts. No key. 60 requests a minute per IP. Prices are decimal strings.",
  },
  servers: [{ url: "https://halisi.codewitheugene.top/api/v1" }],
  paths: {
    "/health": { get: { summary: "Health check", responses: ok("ok") } },
    "/market-hours": { get: { summary: "U.S. market status and the next open or close (UTC)", responses: ok("Market status") } },
    "/markets": { get: { summary: "Every supported company with consensus price, 24 h change and badge", responses: ok("Markets") } },
    "/markets/{ticker}": { get: { summary: "One company: listings per chain, deviations, chosen listing and why, 1 day candles", parameters: ticker, responses: ok("Market detail") } },
    "/real-price/{ticker}": { get: { summary: "Compact real-price badge payload for widgets and bots", parameters: ticker, responses: ok("Real price") } },
    "/price-gaps": {
      get: {
        summary: "Current price gaps between listings of the same company",
        parameters: [{ name: "format", in: "query", schema: { type: "string", enum: ["json", "csv"] } }],
        responses: ok("Price gaps"),
      },
    },
    "/receipts/{id}": {
      get: {
        summary: "A public Halisi receipt with a verification block",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", pattern: "^[A-Za-z0-9_-]{10}$" } }],
        responses: ok("Receipt"),
      },
    },
  },
};
