# The problem

> **A Kenyan saver with KSh 2,000 a month and an M-Pesa account can't buy a slice of Apple at the real price, keep it in a wallet they control, and get proof they weren't overcharged.**

Evidence labels: **[measured]** is our own data from the True Markets API on 23 Nov 2026 · **[C]** is confirmed from a primary source · **[R]** is reported by a secondary source · **[I]** is our inference. Sources are listed at the end.

---

## 1. Who we are building for

**Wanjiru, 26, Nairobi.** A salaried (or gig) worker who lives in M-Pesa, belongs to a chama, and puts aside KSh 500–5,000 a month. She has heard of "investing in Apple" from TikTok and friends, and wants dollar exposure and long-term growth. She does not have a U.S. bank account, a credit card she wants to use online, or patience for a 40-page KYC form.

This segment is large and reachable:
- **Mobile money:** about 40M Kenyans use M-Pesa every month **[R]**.
- **Chamas:** about 30% of adults use them (FinAccess 2024) **[R]**.
- **Crypto:** Sub-Saharan Africa received $205B+ in crypto in Jul 2024–Jun 2025 (+52% YoY), and Kenya is in the region's top five **[C, Chainalysis 2025]**.
- **Dollars:** foreign-currency deposits are about 20% of Kenyan bank deposits **[R]**.
- **Remittances:** they reached $5.04B in 2025, more than half of it from the U.S. **[R, CBK]**.

People want dollar assets. What is broken is the route to them.

## 2. Problem 1: access is expensive, custodial and slow

| Option today | What it costs Wanjiru |
|---|---|
| Local U.S.-stock apps (e.g. Hisa via DriveWealth) | About a 1% buy fee; app reviews cite crashes, slow support, withdrawals taking more than a week **[R]** |
| Fund-style apps (e.g. Ndovu) | $50 minimum deposit **[R]** |
| Global brokers (eToro, Gotrade) | Card or wire funding (FX + bank fees), $5–$50 withdrawal fees, $10/month inactivity fees **[R/C]** |
| Offshore crypto exchanges (Bitget, Binance) | Unlicensed in Kenya; funded via P2P M-Pesa with counterparty and scam risk; aggressively market **25× leverage** on stock perps to retail **[C/R]** |

All of these are **custodial**: the app or broker holds the asset, and the user holds an IOU. When the regulator or the bank moves, users are stuck. In April 2021 Nigeria's SEC ordered Chaka, Bamboo, Risevest and Trove to stop offering foreign stocks, and a court later froze their bank accounts on the central bank's request **[C/R]**. Kenyan regulators now warn about unlicensed "U.S.-stock" schemes such as QVSE, which drew in thousands **[R]**.

**[I]** For a KSh 500 saver, today's options are either too expensive, too custodial, or too dangerous.

## 3. Problem 2: tokenized stock prices are not anchored, and small buyers can't tell

Tokenized stocks fix a lot. They trade 24/7, settle in seconds, can be bought from $1, and sit in a wallet the user controls. The market passed **$3B in early Nov 2026** **[C, Coin Metrics]**, and Robinhood Chain, Coinbase (Base) and xStocks (Solana) now all issue them **[R]**.

**But the same stock trades at different prices depending on the chain and pool you happen to hit.** We measured it ourselves using True Markets' public market data: hourly closes of every stock listed on more than one chain, 16–23 Nov 2026 **[measured]**:

| Stock | Listings compared | Average gap between listings | Worst gap in 7 days |
|---|---|---|---|
| Amazon | AMZN (Robinhood) · AMZNC (Base) · AMZNX (Solana) | 2.67% | **6.72%** |
| Apple | AAPLC (Base) · AAPLX (Solana) | 0.46% | **6.49%** ($351.11 vs $329.70 in the same hour) |
| Microsoft | MSFT · MSFTC · MSFTX | 1.18% | 2.82% |
| Alphabet | GOOGL · GOOGLC · GOOGLX | 0.92% | 2.59% |
| S&P 500 ETF | SPY · SPYX | 0.57% | 1.80% (on a Saturday, market closed) |
| Tesla | TSLA · TSLAC · TSLAX | 0.49% | 1.31% |
| NVIDIA | NVDA · NVDAC · NVDAX (+ NVDAon) | 1.22% | NVDAon printed **$244.71 vs ~$152** elsewhere: a thin pool with a broken print |

Method and raw output: [evidence/divergence-2026-11-23.txt](evidence/divergence-2026-11-23.txt). We grouped listings by underlying ticker, then took hourly closes from `GET /v1/defi/market/assets/candles?chain=…&address=…&window=7d&resolution=1h` and the spread `(max − min) / min` per hour.

Independent research agrees:
- **Spread and slippage on small orders:** for a $1,000 order, average spread plus slippage exceeds the visible price gap between token and stock, *before fees* **[C, Coin Metrics, Nov 2026]**.
- **Liquidity after the U.S. close:** liquidity within 1% of mid falls 19–33% after the U.S. close **[C]**. That is daytime in Nairobi.
- **Launch week:** tokens printed at 12% above Apple and 4× Amazon, and one AMZNX trade went off at over 100× **[C]**.
- **The CEO's framing:** True Markets' CEO calls this "**unanchored pricing**": "If you buy tokenized Nvidia, you should get Nvidia prices."

**[I]** A retail buyer sees a ticker and a number. They can't see which listing is mispriced, whether the market is closed, or what they actually paid against the real stock. **There is no receipt.** On an AMM you "get whatever price the pool gives you, with no record of whether it was a good fill" (True Markets' own hackathon brief).

## 4. Problem 3: self-custody is the answer, but seed phrases are not

Non-custodial wallets solve the "app gets frozen" problem: the user holds the keys. But the classic wallet UX (seed phrases, gas tokens, chain selection, bridges) loses mainstream users at the first screen. **[I]** Asking Wanjiru to write down 24 words, buy SOL for gas, and know that "AAPLX on Solana" and "AAPLC on Base" are both Apple is a non-starter.

Passkeys (Face ID / fingerprint, synced by iCloud Keychain or Google Password Manager) now work in every major browser. True Markets Gateway can make a user's wallet signable **only by that user's passkey** (Account API, since 10 Nov 2026) and sponsors gas. The pieces exist, but nobody has put them together for this user.

## 5. Problem 4: guidance is either absent, unaffordable or unsafe

First-time investors need help turning "I want to save for a car in 3 years" into something concrete. Human advisers are out of reach at KSh 2,000 a month. AI chat assistants are everywhere, but:
- Only about 26% of investors trust public AI tools for financial advice **[R, FCA survey]**.
- Regulators (SEC/FINRA in the U.S., and the CMA in Kenya with its new robo-advisory permits) expect suitability, disclosure and human control **[R]**.
- The state of the art (Robinhood's agentic trading, 2026) is **explain, then confirm**: ring-fenced limits, a log of every action, and a human approving every trade **[R]**.

**[I]** Unsafe pattern: an AI that holds keys or trades by itself. Useless pattern: an AI that only chats. What is missing is an AI that **plans and explains, then hands the user an order they approve with their own fingerprint**.

## 6. Problem 5: the last mile is M-Pesa, not a card

- Gateway's built-in ramps are Coinbase, PayPal, Apple Pay and Google Pay. There is no confirmed card/bank purchase for Kenya on Coinbase Onramp **[C/R]**.
- Yellow Card exited retail around Dec 2025 / Jan 2026 **[R]**.
- The deepest real route from M-Pesa to USDC today is P2P on an exchange that is unlicensed in Kenya **[R]**.
- Licensed M-Pesa↔stablecoin rails (Kotani Pay and similar) are B2B APIs **[R]**.

**[I]** The honest answer for a hackathon is to start where real money already flows:
1. **USDC sent directly to the user's own wallet address**, from any exchange, a friend, or **family abroad**. Remittances are 5–8% via Western Union versus 1.5–3% on stablecoin rails **[R]**.
2. Show the user clearly how to do that.
3. Make "Ask family to fund my account" a first-class feature.

A licensed M-Pesa partner is the production path.

## 7. Why now

| Shift | Date |
|---|---|
| Kenya's VASP Act in force; licensing window opened by CBK and CMA | 4 Nov 2025; 13 Nov 2026 **[C/R]** |
| Robinhood Chain mainnet; Coinbase tokenized stocks on Base for non-U.S. users | Jul / Aug 2026 **[R]** |
| True Markets' NVDAc order book with price protection; Gateway passkey users; country restrictions API | 2 Oct; 10 Nov; 17 Nov 2026 **[C]** |
| Tokenized stocks pass $3B | Nov 2026 **[C]** |
| Passkeys supported by every major browser and synced across devices | 2024–2026 **[C]** |

## 8. Constraints we accept (being honest makes the pitch stronger)

- **Regulation.**
  - Tokenized stocks are not shares, and Kenyan law gives them no investor protection **[C, CMA via The Standard]**.
  - A production launch needs a VASP and/or CMA licence (or the CMA sandbox).
  - We build a **prototype, clearly labelled**: non-custodial (we never hold funds or keys), disclosures on every trade, education rather than advice, and no leverage.
- **The shilling.** The KES has been stable since 2024 (~129/USD), and local money market funds pay ~9% **[R]**. So our story is about **access, cost and proof**, not "the shilling is collapsing".
- **Market hours.** U.S. exchanges are open ~32.5 of 168 hours a week **[C]**. Outside them, token prices are a best guess. We show that rather than hide it.

## 9. The problem statement we will defend to judges

> Hundreds of millions of people outside the U.S. can now *technically* own U.S. stocks as tokens. In practice:
> - they pay hidden price gaps of up to **6.7% between listings of the same stock** (measured this week);
> - they hand custody to apps that can be frozen;
> - they wrestle with seed phrases and gas;
> - they get advice from no one, or from an AI that shouldn't be trusted with their money.
>
> **Halisi** makes owning a U.S. stock from Nairobi as simple as an M-Pesa payment: one Face ID tap, at the real price, with a receipt that proves it, in a wallet only you can sign for.

---

### Sources
Chainalysis SSA 2025 (chainalysis.com/blog/subsaharan-africa-crypto-adoption-2025) · Coin Metrics "Stock market that never sleeps" (coinmetrics.substack.com, 3 Nov 2026) · TechCrunch on the Nigeria SEC (8 Apr 2021) · Tekedia on the account freeze · The Standard, "Kenyans tap US stocks through tokenised crypto platforms" (26 Sep 2025) · The Star on stock perps (21 Nov 2025) · CBK VASP Act notice and CBK–CMA VASP Regulations notice (Nov 2026) · Kenyans.co.ke on CMA warnings (QVSE) · ITWeb/CBK remittances 2025 · Safaricom FY26 (Techweez) · FinAccess 2024 (CBK) · IntelliNews on Yellow Card · Coinbase Onramp countries docs · Hisa App Store reviews and the Serrari 2026 comparison · Fortune on Robinhood agentic trading (Sep 2026) · True Markets Luma brief and Fortune/press on CEO quotes. Full URLs are in [research.md](research.md) and the research notes in this session.
