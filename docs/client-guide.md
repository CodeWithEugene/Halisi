# Client guide: Halisi Android app and web app

How `client/` is built, run and extended. Design rules live in [../UI/README.md](../UI/README.md), the screens in [../UI/screens.md](../UI/screens.md), and the brand tokens in [../branding/brand-guide.md](../branding/brand-guide.md).

> **⚠ DECISION CHANGED (23 Nov 2026, by Eugene): no Expo, no React Native, no Capacitor or WebViews.**
> - **Android:** a fully native app in `android/`, written in **Kotlin + Jetpack Compose** (Material 3 themed with the brand tokens). It uses Android Credential Manager for passkeys, Retrofit/OkHttp + kotlinx.serialization for the API, and Gradle (Kotlin DSL). Build: `./gradlew installDebug` on the emulator.
> - **Web app:** a separate **React + TypeScript (Vite)** app in `client/`, served at `/app`, with every service from the Android app. Passkeys via WebAuthn.
> - Both apps talk to the same `/api`. Screens and copy follow `UI/screens.md` on both.
>
> Sections below that mention Expo, React Native or `expo-*` packages are **superseded**. They will be rewritten when the Android and web apps are scaffolded. The URL map (§2) and the signing rules (§5: byte-exact payloads, one prompt per payload, no logging of secrets) still apply.

## 1. Platform decision (original, superseded)
**One codebase, two targets: Expo (React Native) + Expo Router, compiled to a native Android app and to a web app (React Native Web).**

| Option | Verdict |
|---|---|
| **Expo universal app** (chosen) | One set of screens and logic. Native Android UI (real RN views, Android passkeys via Credential Manager). The web build has every feature. TypeScript like the server |
| Kotlin/Compose app + separate React web app | Two UIs for one solo builder in 5 days: no |
| Capacitor-wrapped PWA | Not truly native; passkeys inside a WebView are unreliable on Android |

Tooling on this machine: Android SDK, Java 21, adb, EAS CLI 27.x (checked 23 Nov). Native builds run locally with `npx expo run:android`; release APKs come from `eas build` or Gradle.

## 2. Where it runs
One origin keeps passkeys simple (one rpId):

| URL | What |
|---|---|
| `https://halisi.codewitheugene.top/` | Marketing site (`marketing/`, static) |
| `https://halisi.codewitheugene.top/app/` | Web app (`client/`, `expo export --platform web`, static SPA) |
| `https://halisi.codewitheugene.top/api/*` | Server (`server/`, Vercel functions in fra1) |
| `https://halisi.codewitheugene.top/r/:id` | Public receipt page (server-rendered meta for sharing) |
| `https://halisi.codewitheugene.top/.well-known/assetlinks.json` | Android App Links + passkey association with the app's signing certificate |

**rpId = `halisi.codewitheugene.top`** on web and Android, so a passkey synced in Google Password Manager works on both. The Android app calls the API with absolute URLs; the web app uses relative `/api`.

## 3. Folder layout
```
client/
├── app.config.ts            Expo config (name, slug, android.package "top.codewitheugene.halisi", intentFilters, plugins)
├── app/                     Expo Router routes (file = screen; IDs from UI/screens.md in comments)
│   ├── _layout.tsx          fonts, theme, QueryClient, auth gate, mode banner
│   ├── (onboarding)/        welcome, before-you-start, create-wallet, wallet-ready, sign-in      (S02–S06)
│   ├── (tabs)/_layout.tsx   TabBar on phones, NavRail ≥600, Sidebar ≥1024
│   ├── (tabs)/index.tsx     Home (S07)
│   ├── (tabs)/markets/      index (S08), [ticker].tsx (S09)
│   ├── (tabs)/mshauri/      index (S26), [planId].tsx (S27)
│   ├── (tabs)/portfolio/    index (S18), [group].tsx (S19), activity.tsx (S20)
│   ├── (tabs)/account/      index (S28), security, disclosures, help (S29–S31)
│   ├── trade/               amount, preview, progress, [orderId] receipt (S11–S17), modal stack
│   ├── fund/                index, receive, family, mpesa, arrived (S21–S25)
│   └── r/[id].tsx           public receipt (S32), no auth
├── src/
│   ├── theme/               tokens.ts (colours, type, radius, spacing from the brand guide), useTheme.ts
│   ├── components/          UI kit from UI/README.md §5 (one component per file)
│   ├── api/                 client.ts (Hono RPC `hc<AppType>`), queries.ts (TanStack Query hooks)
│   ├── signing/             signer.ts (interface), signer.web.ts, signer.native.ts
│   ├── i18n/                en.json, sw.json, t() helper
│   └── lib/                 format.ts (money, %, bps, KSh hint), market-hours.ts
├── assets/                  fonts (Manrope, JetBrains Mono), icons, splash, adaptive icon (from branding/)
└── test/                    jest-expo + React Native Testing Library
```

## 4. Core building blocks
- **Styling:** `StyleSheet` + `src/theme/tokens.ts`, with no CSS-in-JS library. `useTheme()` returns light or dark tokens from the system setting or the user's override. Brand rules are enforced in tokens: no gradients, and lime only as a fill.
- **Fonts:** `expo-font` loads Manrope (500/600/700/800) and JetBrains Mono. Amounts use `fontVariant: ['tabular-nums']`.
- **Data:** TanStack Query for all server state, with sensible `staleTime`s (prices 15 s, catalog 10 min, portfolio 10 s). Mutations for orders invalidate portfolio and activity.
- **API client:** `hc<AppType>(baseUrl)` gives typed routes straight from `server/src/app.ts`, with no hand-written types.
- **Auth:** web uses an httpOnly cookie (same origin). Android uses a bearer session token stored in `expo-secure-store`. The server accepts both.
- **Responsive shell:** `useWindowDimensions()` picks `TabBar` (<600), `NavRail` (600–1023) or `Sidebar` (≥1024). On web ≥1024 the Trade flow renders as a side panel (see UI/web.md).
- **QR codes:** `react-native-qrcode-svg`. **Charts:** a small custom line chart on `react-native-svg` (line only, no gradient fill).
- **Haptics (Android):** a light tick on a confirmed trade and on a receipt stamp (`expo-haptics`), off under reduced motion.

## 5. Signing (the security-critical part)
`Signer` interface:
```ts
interface Signer {
  mode: "passkey" | "device";
  register(options): Promise<PasskeyAttestation | { signerPublicKey: string }>;
  stamp(payload: string): Promise<string>;      // live/paper: returns the True Markets signature entry
  assert(challenge: string): Promise<Assertion>; // practice: user-intent proof
}
```
- **Web (`signer.web.ts`):** `@simplewebauthn/browser` for register/assert; `@turnkey/webauthn-stamper` (`rpId: "halisi.codewitheugene.top"`) for `stamp`. Device-key fallback: `@turnkey/indexed-db-stamper`.
- **Android (`signer.native.ts`):** Android Credential Manager passkeys via `@turnkey/react-native-passkey-stamper` (wraps `react-native-passkey`). This needs a **development build** (not Expo Go) and `assetlinks.json` on the rpId domain listing the app's SHA-256 signing fingerprint. Device-key fallback: a P-256 key generated with `@noble/curves`, stored in `expo-secure-store` (hardware-backed keystore).
- Payloads are passed **byte-exact** and signed in order; one biometric prompt per payload.
- Never log payloads, signatures or keys.

## 6. Running it
```bash
npm install
```
Expo dev server (press `w` for web):
```bash
npm run dev -w client
```
Native Android dev build on an emulator or USB device (passkeys need this, not Expo Go):
```bash
npm run android -w client
```
Static web export (output goes to `client/dist`, served at `/app`):
```bash
npm run build:web -w client
```
Installable Android APK for judges (EAS preview profile):
```bash
npx eas build -p android --profile preview
```

## 7. Conventions
- One screen = one route file. Business logic lives in hooks and `src/lib`, never in JSX.
- Components are stateless where possible, with props typed and accessibility labels required (lint rule).
- Copy is never hard-coded: `t("trade.preview.title")` keys, with English and Swahili JSON. Pseudo-locale testing for length.
- Money arrives from the server as decimal strings. Format with `format.ts`, never do maths on floats in the client.
- Every screen designs the states in UI/README.md §6.
- Accessibility: `accessibilityRole`, `accessibilityLabel`, `accessibilityHint` on interactive views; amounts announced with currency; 48 dp targets; respects font scaling to 200%.

## 8. Testing
- `jest-expo` + React Native Testing Library: components (RealPriceBadge, PreviewCard, Receipt), hooks (`useTrade` state machine), format helpers.
- Signer adapters: contract tests with mocked platform APIs (byte-exact payload, order preserved).
- Manual device checklist before each release: Android (Pixel emulator + one real phone, TalkBack on), Chrome and Safari desktop, keyboard-only web pass.

## 9. Release checklist (hackathon)
- [ ] `assetlinks.json` deployed with the release key fingerprint; App Links verified (`adb shell pm get-app-links top.codewitheugene.halisi`).
- [ ] APK built and uploaded (GitHub release + link on the marketing `/download` page).
- [ ] Web export deployed under `/app`; `noindex` on app routes.
- [ ] Icons and splash from `branding/logo/` (adaptive icon foreground and background).
- [ ] Practice / Paper / Live labelled on every money screen.
