---
slug: /learn/tokenized-stock-price-gaps
title: 'Tokenized Stock Price Gaps: Weekly Data Report · Halisi'
description: How far apart do tokenized listings of the same stock trade? Weekly measurements across Robinhood Chain, Base and Solana, with method and CSV.
primaryQuery: tokenized stock price difference data
schema:
- Article
- Dataset
- BreadcrumbList
---

# The weekly price-gap report

> **This week (16–23 Nov 2026), the same stock traded up to 6.72% apart across tokenized listings** (Amazon: Robinhood Chain vs Base vs Solana). Apple's two listings were 6.49% apart in one hour, and the S&P 500 ETF gapped 1.80% on a Saturday. Most blue-chip gaps averaged under 1.2%.

**Method:**
- Source: True Markets public market data.
- Grouping: every tokenized stock listed on more than one chain, grouped by underlying ticker.
- Prices: hourly closes from `GET /v1/defi/market/assets/candles` (window 7 days, resolution 1 h).
- Metric: spread per hour = (max − min) / min across listings.
- Reported: the average and the maximum per stock.
- Outliers: broken thin-pool prints are flagged, not hidden.
- Reproduce: `scripts/measure-divergence.ts` in our public repo. Raw output: `docs/evidence/divergence-2026-11-23.txt`.

**This week's table:** the full 17-stock table (generated). Download CSV.

**Why it matters:** see [Real-Price Check](/real-price).

**Updated weekly.** Previous weeks are archived below.
