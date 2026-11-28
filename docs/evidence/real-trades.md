# Real trades on mainnet (28 Nov 2026)

Live orders from the Halisi web app on production (https://halisi.codewitheugene.top/app). Each was signed with the account's passkey through `@turnkey/webauthn-stamper` and executed through the True Markets Gateway (`POST /v1/gateway/orders`, then `/execute` with `auth_type: "web_authn"`). The wallet is the account's Gateway passkey wallet on Solana, `AMXnv435RAQtTr2NHFAyXoE6nbmD5Wb7kWWvBzLna6Rp`, funded with test USDC from True Markets on 26 Nov.

| Time (UTC) | Order | USDC | Fill | vs real price | Gateway fee | Receipt | Transaction |
|---|---|---|---|---|---|---|---|
| 11:30:20 | Buy 0.00276088 AAPLX | 10.3509 → 9.3509 | $362.2034 | +54.1 bps | $0.005 | [T6BSSAZyE1](https://halisi.codewitheugene.top/app/r/T6BSSAZyE1) | [2Ss5Dgo…FTTk](https://solscan.io/tx/2Ss5Dgo2jF3pXD7xzbtpEnqvUoLQd5PxsoUvFNehou5S8HSNmmg5ZvPqbxXs7XcQoJQanU1yyMWM3Vx3PBVbFTTk) |
| 11:41:41 | Buy 0.00276425 AAPLX | 9.3509 → 8.3509 | $361.7618 | +46.5 bps | $0.005 | [E4agRQLHN0](https://halisi.codewitheugene.top/app/r/E4agRQLHN0) | [2xbrd6N…iBbUa](https://solscan.io/tx/2xbrd6NfdBwofbortKqQ1Ey6SAk5whvP5QCtNT6E5j2qvBHo7cY9XgWGoMGN4erRxaCtmvK9sus32UA9YxAiBbUa) |
| 11:42:42 | Sell 0.00552513 AAPLX (all) | 8.3509 → 10.3289 | $358.0082 | +57.7 bps | about $0.01 | [Bo6BPbQKre](https://halisi.codewitheugene.top/app/r/Bo6BPbQKre) | [2Uawi7v…Lty6R](https://solscan.io/tx/2Uawi7vJZZ7QqmXipq8wAVu5RFSnatv9uXBo9EoGYq9wynJ7icnuej2nPN6nMGm2mMpCFCY1LNb3b7JjbeVLty6R) |

Balances and timestamps were read from Solana mainnet with `getTransaction`. The round trip cost $0.022: the weekend spread plus fees.

## How to check one yourself

```bash
curl -s https://halisi.codewitheugene.top/api/v1/receipts/T6BSSAZyE1
```

The `verification` block recomputes the fill from the amount and quantity and returns the on-chain link.

## What went wrong first, and what changed

All three issues are fixed in the code, with tests.

1. **The wrong passkey signed.** The first buy, at 11:21, failed at True Markets with "Unexpected error". The browser also held another Halisi account's passkey, and the stamper let it sign. Now the stamper allows only the account's own credentials, and the server refuses a stamp from any other passkey before calling execute.
2. **Retrying after a closed passkey prompt hit a dead end.** The second try showed "This order was already sent". A live preview is now replaced with a fresh quote after a passkey failure.
3. **The sell ran into True Markets' $1 minimum.** True Markets refuses any trade under $1, and $1 of Apple bought at a weekend premium was worth $0.99, so selling it all was refused. Create-order answered "Trade size below minimum of $1.00" with no payloads. Halisi now says to buy a little more before selling everything, and shows True Markets' reason for any order it can't sign. That is why the sell came after a second $1 buy.
