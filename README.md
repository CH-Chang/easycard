# 嗶一下划算嗎

English | [繁體中文](README-zhTW.md)

An Android app for EasyCard holders in Taiwan. It reads your ride history, shows whether last month's commute was good value, and tracks which rebates you have claimed. The app itself is in Traditional Chinese.

> **Unofficial.** Not affiliated with EasyCard Corporation or any transport operator. Query only your own card. Results are for reference only, and you use the app at your own risk. Read the [terms of use](DISCLAIMER.md) first.

## How it works

The interface is built with React, Tailwind CSS and Motion, and packaged with Capacitor. The phone talks to the EasyCard website directly, with no server in between. The query flow is based on [easycard-mcp](https://github.com/MCP-tw/easycard-mcp), and the user enters the captcha.

- Saved card numbers, birthdays, names and last-read balances, and claimed rebates, stay in the app's private storage. They are excluded from Android cloud backup.
- Transactions stay in memory and are gone when the app closes.
- Holding a chip EasyCard to an NFC phone reads its number, balance and pass dates. These are open to any reader: the app uses no keys and never writes to the card. Older cards and most co-branded cards cannot be read, and ride history always comes from the website. The commands and data layout follow the findings of [holycard](https://github.com/PinLin/holycard); the code is our own.
- On launch, the app checks GitHub Releases for a newer version. It verifies the downloaded APK against the SHA-256 from GitHub before handing it to Android to install.

## Development

Requires Node.js 24, JDK 21 and the Android SDK.

```bash
npm install
npm test
npm run dev   # develop in a browser at http://localhost:5173
npm run apk   # build release/easycard.apk
```

The EasyCard website temporarily blocks IP addresses that connect too often. For repeated tests, set `VITE_SITE` to point a debug build at your own fake site. `VITE_RELEASE` does the same for the update check.

## Releasing

1. Update `version` in `package.json`, and rewrite `RELEASE_NOTES.md` and `RELEASE_NOTES-zhTW.md`.
2. Push a tag with the same version, for example `git tag v1.0.1 && git push origin v1.0.1`.

GitHub Actions tests, signs and publishes the release, and installed apps then offer the update. The update card shows the bullet points of `RELEASE_NOTES-zhTW.md` above its first heading. The signing key is in the repository secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. `npm run apk` signs with the local debug key, so its APK and a released one cannot replace each other.

## Updating the fare rules

Rebate tiers and pass prices are in `src/lib/rules.ts`, last checked on 2026-12-26. Rules marked `confidence: 'check'` come from the media or old announcements, and the app says so.

Station fares are in `src/lib/fares.json`, generated from the [TDX](https://tdx.transportdata.tw) open data of the Ministry of Transportation by `node scripts/fares.mjs`. Run it again when an operator changes its fares.

### Rides on a monthly pass

Pass rides cost 0 yuan in the history, so `src/lib/estimate.ts` estimates each fare from, in order: the fare the user picked, the card's full-fare counter, the station fare table, rides paid for earlier, and the basic fare. Estimates never enter the claim ledger.

## Copyright and terms

Copyright © 2026 CH-Chang. All rights reserved. The source code is public for viewing and is not released under an open-source license.

- [Terms of use](DISCLAIMER.md): unofficial status, accuracy, personal data and liability
- [Third-party licenses](public/licenses.txt): packages and fonts in the app, updated by `npm run build`
