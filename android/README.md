# Halisi for Android

Native Kotlin + Jetpack Compose (Material 3) app. Package `top.codewitheugene.halisi`, minSdk 28 (Credential Manager passkeys), target 35. Screens follow `UI/screens.md` (IDs S01–S33 are in the file headers), copy follows `UI/states.md`, colours and type follow `branding/brand-guide.md`.

## Build and run

```bash
./gradlew assembleDebug
```

```bash
./gradlew testDebugUnitTest
```

```bash
./gradlew installDebug
```

S03 detects the country from the SIM, then the mobile network, then the server's `GET /api/geo` (the visitor's IP country from Vercel), then the phone's region; "Change" picks another. U.S. and U.K. are restricted. Emulators report a U.S. SIM, so either use "Change" or, in debug builds, start with an override:

```bash
adb shell am start -S -n top.codewitheugene.halisi/.MainActivity --es country KE
```

## Layout

| Path | What |
|---|---|
| `ui/theme/Theme.kt` | Brand tokens (Indigo, Lime, Ink, neutrals, gain/loss/warn), Manrope + JetBrains Mono, light and dark |
| `ui/components/` | UI kit from `UI/README.md` §5: band + sheet, buttons, mode chip, StockRow, RealPriceBadge, ListingTable, chart, QR, banners, error/empty/skeleton |
| `ui/Nav.kt` | Routes, tab bar with the raised Mshauri disc, offline banner |
| `ui/screens/` | Onboarding (S01–S06), Home (S07), Markets (S08–S10), Trade (S11–S14, S16, S17), Portfolio (S15, S18–S20), Fund (S21–S25), Mshauri (S26–S27), Account (S28–S31, S33) |
| `lib/` | Real-Price Check, U.S. market hours in EAT (DST-aware), money formatting |
| `data/Api.kt`, `data/Passkeys.kt` | Real server: `/api/auth/*` and `/api/me` with Credential Manager |
| `data/HalisiData.kt` | Interface for everything else the screens need |
| `data/FakeHalisiData.kt` | **Fake** implementation (see below) |
| `res/values/strings.xml`, `res/values-sw/strings.xml` | English and Kiswahili; the language can be switched in Account |

S32 (public receipt `/r/:id`) is web-only; the Android receipt's Share button sends that link.

## What is real and what is fake

Real: passkey sign-up and sign-in against `server/src/routes/auth.ts`, `/api/me`, session cookie, the Real-Price Check maths, market hours, every error code from `UI/states.md` §2.2.

**Fake (`FakeHalisiData`, labelled "Sample data" on screen)**: markets and prices (S07–S09), quotes and trades (S11–S17), receipts (S15), portfolio and activity (S18–S20), the deposit watcher (S22's "Demo: pretend 25 USDC arrived", S25) and Mshauri plans (S26–S27). Listing prices come from `docs/evidence/divergence-2026-11-23.txt`. Trades are demo only, with $1,000 of pretend USDC; live trading is refused. Demo mode starts with three weeks of sample history (deposits, a family-link transfer, buys, sells, a withdrawal and an approved Mshauri plan) whose activity, receipts, holdings and cash all agree. Swap in a Retrofit implementation of `HalisiData` when the server routes exist.

Images: company logos and the demo avatar photo are bundled; sources and licences are in `licenses/IMAGES.md`.

"Try the demo without a wallet" signs in locally with no passkey and no server account (for phones without passkeys, and for demos while the API is down). It has no wallet address, so the Receive screen shows no QR.

## Passkeys: server and domain setup

The app talks to the server like a browser: a persistent cookie jar carries the challenge and session cookies, and every request sends `Origin: android:apk-key-hash:<hash>`, the same origin Credential Manager writes into `clientDataJSON`. So the server needs **no Android-specific code**, only config:

1. Get the signing certificate's SHA-256 (debug key shown; use the release key for the judges' APK):
   ```bash
   keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android | grep SHA256
   ```
2. Add the app origin to the server's `RP_ORIGINS` (comma-separated). The value is `android:apk-key-hash:` + the base64url (no padding) of those 32 bytes:
   ```bash
   keytool -exportcert -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android | openssl sha256 -binary | basenc --base64url | tr -d '='
   ```
3. Serve `https://halisi.codewitheugene.top/.well-known/assetlinks.json` (content type `application/json`, no redirects):
   ```json
   [{
     "relation": ["delegate_permission/common.handle_all_urls", "delegate_permission/common.get_login_creds"],
     "target": {
       "namespace": "android_app",
       "package_name": "top.codewitheugene.halisi",
       "sha256_cert_fingerprints": ["AA:BB:…:FF"]
     }
   }]
   ```
   The fingerprint is the colon-separated form from step 1. List both the debug and release fingerprints while testing.
4. Without steps 2–3, Credential Manager fails with a `SecurityError`; the app shows "This copy of the app isn't linked to halisi.codewitheugene.top yet" and offers demo mode.

The emulator also needs a Google account and a screen lock for Google Password Manager to store passkeys.
