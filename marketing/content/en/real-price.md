---
slug: /real-price
title: "Real-Price Check: Why Tokenized Stock Prices Differ · Halisi"
description: "The same stock can trade at different prices on different blockchains. Halisi checks every listing before you buy and proves your price after."
primaryQuery: tokenized stock price difference
schema: [WebPage, BreadcrumbList, FAQPage]
---

# The real price, proven.

> **Why do tokenized stock prices differ?** Each blockchain has its own pool of buyers and sellers, so "Apple" on Base and "Apple" on Solana can drift apart, especially when the U.S. market is closed. We measured gaps of up to **6.7%** between listings of the same stock in a single week (16–23 Nov 2026). Halisi compares every listing before you buy and records the price you got.

## What we measured
Hourly prices for every stock listed on more than one chain, 16–23 November 2026, from True Markets market data:

| Stock | Average gap | Worst gap |
|---|---|---|
| Amazon (3 listings) | 2.67% | 6.72% |
| Apple (2 listings) | 0.46% | 6.49% |
| Microsoft (3 listings) | 1.18% | 2.82% |
| S&P 500 ETF (2 listings) | 0.57% | 1.80% (on a Saturday) |
| Tesla (3 listings) | 0.49% | 1.31% |

Method and raw data: [the weekly price-gap report](/learn/tokenized-stock-price-gaps).

## Before you buy: the Real-Price Check
For each company, Halisi:
1. **finds every tradable listing** (Robinhood Chain, Base, Solana);
2. **computes a consensus price**, ignoring broken outliers;
3. **shows a badge**: 🟢 *Real price* (listings within 0.5%) · 🟡 *Check price* (within 2%) · 🔴 *Prices differ* · ⏸ *Market closed*;
4. **picks the listing closest to the real price** and tells you why.

On 🔴 or when the market is closed, Halisi asks you to confirm and suggests a smaller amount.

## After you buy: the Halisi Receipt
- **Reference price**: the real-stock reference at the moment you ordered.
- **Your fill**: the price you actually paid, and the **slippage** in basis points.
- **Fee**: exactly what you were charged.
- **Route**: where True Markets matched your order (its order book or on-chain) and why ("best price after fees").
- **Every listing at that moment**, so you can see what you saved.
- **On-chain proof**: a link to the transaction.

Receipts can be shared as an image or a link. Anyone can verify them.

## Why this matters
On most apps, a buy order hits whatever pool is connected and you never learn whether the price was fair. True Markets matches orders against professional market makers and rejects prices too far from the reference. Halisi turns that protection into something you can see.

## FAQ
**Is a 1% gap a lot?** On a long-term investment it can be more than a year's worth of fees. On every trade it adds up.

**Can Halisi guarantee the price?** No. Prices move. We guarantee to show you what you paid against the reference, every time.

**Does the gap close?** Usually, when the U.S. market reopens. That's why Halisi warns you about off-hours trades.
