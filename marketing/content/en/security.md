---
slug: /security
title: "Is Halisi Safe? Passkeys and Self-Custody Explained · Halisi"
description: "Your Halisi wallet opens only with your passkey, and every transaction needs two approvals. Halisi itself cannot move your money. Here's how."
primaryQuery: is it safe to buy tokenized stocks
schema: [WebPage, BreadcrumbList, FAQPage]
---

# Your fingerprint is the only key.

> **Can Halisi move my money?** No. Your wallet's transactions must be approved by **your passkey**, which stays on your device, *and* co-signed by True Markets for an order you placed. Halisi's servers hold no key to your wallet, and neither party can move funds alone.

## How your wallet is protected
- **Passkey, not password.** When you create your wallet, your phone makes a cryptographic key in its secure hardware. It never leaves your device, and it syncs only through your own Google or Apple account.
- **Two approvals, every time.** Every transaction needs your passkey's signature and True Markets' co-signature. True Markets only co-signs transactions it built for orders you placed.
- **Keys in a secure enclave.** Wallets run on Turnkey, which generates wallet keys inside secure hardware where no one, including Turnkey, True Markets or Halisi, can read them.
- **No seed phrase to steal.** There are no 24 words to write down or lose.

## What Halisi can and can't do
| Halisi **can** | Halisi **can't** |
|---|---|
| Show you prices, previews and receipts | Approve a transaction from your wallet |
| Place an order *you* approved | Withdraw or send your money |
| See your balances, to show them to you | See or copy your passkey |

## If you lose your phone
Your passkey syncs with your Google Password Manager (or iCloud Keychain on web). Sign in on a new device with the same account and your wallet is back. If you used *device-only* mode, move your funds out before switching phones. The app shows a reminder.

## Our honest limits
- Halisi is a **prototype**, not a licensed service. Use small amounts.
- Tokenized stocks are issued by third parties (Robinhood, Coinbase and others). Their terms apply.
- Blockchain transfers are final. Always check the network (Solana) before sending.

## Responsible disclosure
Found a security issue? Email [eugenegabriel.ke@gmail.com](mailto:eugenegabriel.ke@gmail.com) with "Security" in the subject, or call/WhatsApp [+254 746 152 008](tel:+254746152008). We reply within 48 hours. Please don't test against other users' accounts.
