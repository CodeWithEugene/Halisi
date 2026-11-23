# Free live API checks

| Date (UTC) | Call | Result |
|---|---|---|
| 2026-11-23 12:30 | `POST /v1/gateway/quotes` (org token, no user), AAPLC **CeFi** listing (`e329ad7c…`, venue `cefi`), $10 buy | 200 `{qty: "0.028", price: "347.087", notional: "9.718436", fee: "0.0038873744"}` |
| 2026-11-23 12:50–13:00 | `POST /v1/gateway/quotes` on **DeFi** stock listings (AAPLX Solana, NVDAX, NVDAC Base, NVDA Robinhood chain), with and without `TM-On-Behalf-Of` | 403 `permission_denied` "forbidden" every time; practice previews fall back to quote-only create-order (needs a real Gateway user) or a labelled estimate |
| 2026-11-23 | `GET /v1/defi/market/prices/history/batch?asset_ids=<Gateway ids>` | every id `not_found: unknown symbol`; per-listing `/v1/defi/market/assets/candles` works (EVM addresses lowercased) |
| 2026-11-23 | `GET /v1/defi/market/assets/candles` for SNDK (Robinhood chain), `1d`/`15m` | >20 s (timed out); `1h` 6 s; Solana listings ~1 s |
| 2026-11-23 | Mshauri plan, `claude-haiku-5-5`, effort low, goal "Nataka kuanza na $10" | Kiswahili plan SPY 80% / SGOV 20%, ~15 s end to end |
