---
slug: /legal/privacy
title: "Privacy Policy · Halisi"
description: "What Halisi collects, why, who we share it with, how long we keep it, and your rights under Kenya's Data Protection Act 2019."
status: "DRAFT: review by a qualified data-protection lawyer before production launch"
lastUpdated: 2026-11-23
schema: [WebPage, BreadcrumbList]
---

# Privacy Policy

**Last updated:** 23 November 2026 · **Applies to:** the Halisi Android app, the Halisi web app (`halisi.codewitheugene.top/app`), this website and the Halisi Developer API.

> **In short:**
> - We collect only what we need to run your wallet and show you prices and receipts.
> - We never collect passwords, seed phrases or your passkey's private key.
> - We never sell your data.
> - You can ask us to see, correct or delete your data at any time: email [eugenegabriel.ke@gmail.com](mailto:eugenegabriel.ke@gmail.com) or call/WhatsApp [+254 746 152 008](tel:+254746152008).

## 1. Who we are
Halisi is a prototype built by **Eugene Mutembei**, Nairobi, Kenya ("Halisi", "we"), for the True Markets Call for Builders 2026. For the purposes of Kenya's **Data Protection Act, 2019** (the "Act"), we are the **data controller** for the personal data described below.

Contact for anything privacy-related:
- Email: [eugenegabriel.ke@gmail.com](mailto:eugenegabriel.ke@gmail.com) (subject "Privacy")
- Phone / WhatsApp: [+254 746 152 008](tel:+254746152008)

## 2. What we collect

| Category | Examples | Source |
|---|---|---|
| Account | An internal account id, optional display name, optional email | You |
| Passkey (public part only) | The public key and credential id of your passkey; the device type | Your device, when you create your wallet |
| Wallet | Your Solana and EVM wallet addresses, your True Markets user id | True Markets |
| Location (coarse) | Your country, from your internet connection | Our hosting provider (request header) |
| Trading | Previews, orders, fills, fees, receipts, practice-mode activity, deposits and withdrawals to and from your wallet | You, True Markets, public blockchains |
| Mshauri (AI guide) | The goals you type and the plans generated | You |
| Developer API | API key metadata (name, scopes, last used), request logs | You (if you use the Developer API) |
| Technical | App version, device model, OS version, crash and error logs (including request ids), IP address in server logs | Your device / our servers |
| Contact | Emails or messages you send us | You |

**We never collect:**
- passwords;
- seed phrases or recovery words;
- **your passkey's private key**, which never leaves your device;
- M-Pesa PINs;
- card numbers;
- identity documents (the prototype does no KYC).

## 3. Why we use it (purposes and lawful basis)

| Purpose | Data | Lawful basis (Act, s.30) |
|---|---|---|
| Create and secure your wallet; sign you in | Account, passkey public key, wallet | Performance of a contract with you |
| Show prices, previews, the Real-Price Check and receipts; place orders you approve | Trading, wallet | Contract |
| Check whether tokenized stocks may be offered in your country | Coarse location | Legal obligation / legitimate interest |
| Generate Mshauri plans | Your goal text, balances, public prices | Your consent (you choose to use Mshauri) |
| Keep Halisi safe (fraud, abuse, rate limits, debugging) | Technical, trading | Legitimate interest |
| Answer your messages | Contact | Legitimate interest / contract |
| Improve the product (aggregated, de-identified stats) | Trading, technical | Legitimate interest |

We do **not** use your data for advertising and we do **not** make decisions about you based solely on automated processing that have legal or similarly significant effects. Mshauri only *suggests* plans, and every trade requires your own approval.

## 4. Who we share it with (processors and partners)

| Recipient | What | Why | Where |
|---|---|---|---|
| **True Markets, Inc.** | Account id (our random reference, never your name or email), passkey attestation, orders | Creates your wallet and executes your orders | United States |
| **Turnkey** (via True Markets) | Passkey public key, wallet transactions | Secures your wallet keys in secure hardware | United States |
| **Anthropic** (Claude) | Mshauri goal text, balances, public prices: no name, email or id | Generates plans | United States |
| **Vercel** | All app traffic and server logs | Hosting (EU region: Frankfurt) | EU / United States |
| **Neon** | Our database | Storage (EU region) | European Union |
| **Cloudflare** | DNS, cookieless website analytics | Website delivery and statistics | Global |
| **Public blockchains** | Your wallet address and transactions | Settlement; this is public by design | Public |

We never sell or rent personal data. We may disclose data if the law requires it, for example a valid court order.

## 5. International transfers
Some recipients process data outside Kenya (United States, European Union). We transfer data only where the Act's conditions are met (s.48–50): to recipients that provide appropriate safeguards (contractual commitments and security measures), and only the minimum needed. You can ask us for details of those safeguards.

## 6. How long we keep it

| Data | Retention |
|---|---|
| Account, passkey public key, wallet addresses | While your account exists; deleted within 30 days of a deletion request |
| Orders, receipts, trading history | 7 years for live trades (expected record-keeping duties); practice activity is deleted with your account |
| Mshauri goals and plans | 90 days, then deleted |
| Server and error logs | 30 days |
| Messages to us | 2 years |
| Public receipts you shared | Until you un-share them or delete your account (they contain no personal data) |

**Blockchain data cannot be deleted** by anyone: your wallet address and on-chain transactions stay public permanently.

## 7. Your rights (Act, s.26)
You have the right to:
1. **be informed** of how we use your data (this policy);
2. **access** your data;
3. **object** to processing based on legitimate interest;
4. **correct** inaccurate data;
5. **delete** data that is no longer needed;
6. **data portability**: receive your data in a machine-readable format;
7. **withdraw consent** (for example, stop using Mshauri) at any time.

To use any right, email [eugenegabriel.ke@gmail.com](mailto:eugenegabriel.ke@gmail.com) or call/WhatsApp [+254 746 152 008](tel:+254746152008). We reply within **7 days** and act within the time the Act allows. You can also delete your account in the app: **Account → Delete account**.

If you're unhappy with our answer, you may complain to the **Office of the Data Protection Commissioner (ODPC)**, Kenya: [www.odpc.go.ke](https://www.odpc.go.ke).

## 8. Deleting your account and data
- **In the app:** Account → Delete account. Confirm with your passkey.
- **Without the app:** email [eugenegabriel.ke@gmail.com](mailto:eugenegabriel.ke@gmail.com) from your registered email (or include your wallet address) with "Delete my Halisi data".

Before deleting, **move any funds out of your wallet**. Deleting your Halisi account does not delete your on-chain wallet or its contents.

## 9. Security
- Passkeys and two-party approval for every wallet transaction.
- No server-held signing keys.
- Encryption in transit (TLS) and at rest.
- Hashed session tokens.
- Least-privilege access.
- Redacted logs (no keys, tokens or signatures).

No system is perfectly secure. If we discover a breach affecting your data, we'll notify you and the ODPC as the Act requires (within 72 hours to the Commissioner).

## 10. Cookies and similar technologies
- **Web app:** one essential, httpOnly session cookie to keep you signed in. It is not used for tracking.
- **Website:** Cloudflare Web Analytics, which is **cookieless** and does not track you across sites.
- **Android app:** no advertising ids, no third-party trackers. The session token is stored in Android's encrypted keystore.

## 11. Android permissions
- **Internet:** to reach Halisi and True Markets.
- **Biometrics / screen lock:** used by Android's own passkey system. Halisi never receives your fingerprint or face data.
- **Vibration:** confirmation haptics.

We request no access to contacts, SMS, location (GPS), camera, files or microphone.

## 12. Children
Halisi is for people aged **18 and over**. We do not knowingly collect data from children. If you believe a child has created an account, contact us and we'll delete it.

## 13. Developer API users
If you use the Halisi Developer API, we process your API key metadata and request logs to secure and rate-limit the service. If your integration acts for Halisi users, you are responsible for your own lawful basis and privacy notice towards them.

## 14. Changes
We'll post changes here with a new "Last updated" date, and tell you in the app if a change is significant.
