# Error and state map

Every failure a visitor or user can hit, what they see, and where it is logged. Screen IDs follow [screens.md](screens.md).

The server always answers errors as `{ "error": { "code", "message", "requestId" } }`.
- Clients show `message` and offer the `requestId` ("Error code: …") so support can find the log line.
- Logs are JSON lines: `requestId`, route, status, `code`, ms, and `tmRequestId` when True Markets was involved.
- Logs never hold tokens, keys, passkey data, signatures or personal data.

Status key: **built** = in code now · **planned** = designed, built with its feature.

## 1. Marketing site (`marketing/`)

| State | Trigger | What the visitor sees | Log | Status |
|---|---|---|---|---|
| Page not found | Unknown URL | `/404`: "This page isn't here", search links to Home, How it works, FAQ, Learn | Vercel access log (404) | built |
| Server error | The `/assistant` route or SSR throws | `/500`: "Something broke on our side", retry, contact links | `console.error` with the cause class only | built |
| Offline | No network while browsing | The browser's own offline page (static site, no service worker); the AI guide says "You seem to be offline" | none | built (guide) |
| AI guide: too long / bad request | Over 1,000 characters, empty, or over 12 turns | Inline in the chat: "Keep questions under 1,000 characters." | 400 | built |
| AI guide: too many questions | Over 8 a minute from one IP | "Too many questions at once. Try again in a minute." | 429 | built |
| AI guide: not configured | No `ANTHROPIC_API_KEY` | "The guide is offline right now." | 503 | built |
| AI guide: Claude busy | Anthropic 429 | "The guide is busy. Try again shortly." | 503 + cause | built |
| AI guide: Claude error | Any other Anthropic error | "The guide hit a problem. Try again." | 502 + status | built |
| AI guide: refusal | `stop_reason: "refusal"` | "I can't help with that one…" | none | built |
| Hero film fails | Video can't load or autoplay | The poster frame stays; the pause button stays usable | none | built |
| Reduced motion / "Stop animations" | OS setting or the accessibility dock | Still logo, paused film, no transitions | none | built |

## 2. Web app (`client/`, served at `/app`)

### 2.1 App-wide

| State | Trigger | Screen | Status |
|---|---|---|---|
| Route not found | Unknown `/app/...` path | `ErrorScreen` "not-found": link to Home or Sign in | built |
| Crash | Render error caught by the router's error boundary | `ErrorScreen` "crash": reload, requestId if known | built |
| Offline | `navigator.onLine` false / `offline` event | `OfflineBanner` at the top; actions that need the network are disabled with "You're offline" | built |
| Server down | 502/503/504 or the network request fails | `ErrorScreen` "server": "Halisi can't reach its server", retry | built |
| Session expired | 401 on a signed-in route | Redirect to `/app/login?expired=1`, with notice "Your session ended. Sign in again." | built |
| Too many requests | 429 | Inline notice "Slow down a little. Try again in a minute." | built |
| Restricted country | 403 `country_restricted` (US, UK) | `ErrorScreen` "restricted": "Halisi isn't available in your country yet" + waitlist email | built |
| Loading | Any first fetch | Skeleton/spinner with `aria-busy` | built (session check) |

### 2.2 Sign in and create wallet (S04, S06)

| State | Trigger | Code | User sees | Status |
|---|---|---|---|---|
| Passkeys unsupported | No `PublicKeyCredential` in the browser | client `unsupported` | "This browser can't use passkeys. Try Chrome, Safari or Edge on a phone or laptop with a screen lock." | built |
| Cancelled | User closes the OS sheet (`NotAllowedError`) | client `cancelled` | "Sign-in was cancelled. Try again when you're ready." | built |
| Timed out | No response from the authenticator | client `timeout` | "That took too long. Try again." | built |
| Passkey already exists | `InvalidStateError` on create | client `exists` | "This device already has a Halisi passkey. Sign in instead." + switch | built |
| No passkey for Halisi | Sign-in assertion for an unknown credential | `unknown_credential` (404) | "We don't recognise that passkey. Create a wallet first." | built |
| Challenge expired | Over 5 minutes between options and verify | `challenge_expired` (400) | "That took too long. Try again." | built |
| Verification failed | Bad signature, origin or RP ID | `verification_failed` (400) | "We couldn't verify your passkey. Try again." | built |
| Bad input | Body fails validation | `bad_request` (400) | "Something went wrong. Try again." | built |
| Wallet service busy | True Markets 503 after 5 retries | `wallet_busy` (503) | "Our wallet partner is busy. Try again in a minute." | built |
| User limit reached | True Markets 422 | `wallet_limit` (503) | "Sign-ups are paused for now. Join the waitlist." | built |
| Wallet creation failed | Other True Markets error | `wallet_failed` (502) | "We couldn't create your wallet. Try again." + requestId | built |
| Restricted country | `x-vercel-ip-country` is US or GB | `country_restricted` (403) | Restricted screen | built |
| Rate limited | Over 10 auth attempts a minute per IP | `rate_limited` (429) | "Too many attempts. Wait a minute." | built |
| Signed in | Success | — | Redirect to `/app` (Home) | built |
| Signed out | `POST /api/auth/logout` | — | Back to `/app/login` with "You're signed out." | built |

### 2.3 Trading, funding and Mshauri (planned with their screens)

| State | Code from server / True Markets | User sees |
|---|---|---|
| Quote went stale | `quote_stale` | "The price moved. Here's the new one." → re-preview |
| Not enough money | `insufficient_balance` / empty `order_id` | `quote.issues` in plain words → Add money / Practice |
| Below minimum | `amount_below_minimum` | Inline under the amount field |
| Order already sent | `already_submitted` | Go to the order's progress screen |
| Order closed | `order_not_open` | "This order is finished." → receipt |
| Execute outcome unknown | Network drop during execute | "Checking your order…" then read the order (never re-execute) |
| Signing cancelled | `NotAllowedError` on the payload stamp | "Not sent. Nothing was charged." |
| Deposit not seen yet | No transfer after N minutes | "Still waiting for your USDC" + check the network |
| Mshauri refusal / limit | refusal, 3 a minute per user | Friendly message, try again later |

Android equivalents use the same codes and copy. The screens arrive with the native app (Compose `ErrorScreen`, `OfflineBanner`, snackbar for inline errors).
