# ChessRoads for iPhone and iPad

The native app for ChessRoads: the same three 24-week roads, content, engine and account as the website, built with Expo (SDK 58, React Native 0.88, React 19.3, TypeScript, Expo Router).

## What's the same as the website, and why

Consistency with the website and the backend is a hard requirement, because both clients edit the **same progress document**. The website keeps it in `localStorage`, the app keeps it on the device, and the backend stores one copy per account.

| | How it stays in step |
|---|---|
| **Content** | `scripts/extract-content.mjs` copies the puzzles, repertoire, traps, lessons, encyclopedia and the three roads' 24-week plans out of `../index.html`. Nothing is edited by hand. |
| **Engine** | The same Stockfish 19 light build from `../engine`, packed into one offline page (`assets/engine/engine.html`) that runs in a hidden WebView. Refutations, find-the-move checks and endgame drills give the same answers as on the web. |
| **Chess rules** | `src/lib/chess.ts` is a line-for-line port of the web core, including its tolerant SAN parsing. |
| **Progress format** | `src/lib/progress.ts` (`blank`, `migrate`, `mergeState`) and `src/lib/training.ts` are ports of the web code: task keys, spaced-repetition intervals, Elo, review boxes, carry-over rules and "reset wins". |
| **Sync** | Same endpoints and protocol (`backend/README.md`). Each save sends the ETag it last saw. On a `409` the app fetches, merges and retries. Saves happen 2.5 s after a change, when the app goes to the background, and on return after a minute away. |
| **Account** | Email code sign-in, add an email, remove a method, merge accounts, download data, delete account. The flows and wording match the website. |
| **Funnel events** | The app only sends names that `/api/event` already accepts. |

`npm test` enforces this. It runs the website's own code from `index.html` beside the app's ports and checks that random games give identical legal moves, SAN and FEN; that every line and puzzle replays; and that `migrate` and `mergeState` give identical results on 2,000 random documents.

**No backend changes were needed.** CORS only applies to browsers, so the native app calls the API directly.

## Product and design decisions

- **Same information architecture as the web.** Today, Train, Progress and You, so someone who uses both never has to relearn where things are.
- **Today leads with one action.** A large "Up next" card opens the next unfinished task. The full session, the weekly checkpoint and stats sit below it (product review §5.1).
- **Board screens put actions in thumb reach.** The verdict and coach sit under the board, and Hint, Solution, Try again and Next stay in a bar at the bottom, above the home indicator (review B25).
- **The board.** Tap-to-move and drag. Touches that start on empty squares scroll the page (B26). Haptics for moves, captures, right and wrong answers. With VoiceOver on, every square is a button, and opponent moves are announced. Opponent moves animate, unless Reduce Motion is on.
- **Pieces** use a bundled font (Noto Sans Symbols 2), so they never fall back to emoji or platform glyphs (review §5.6). White pieces are layered fill plus outline, because React Native has no text stroke.
- **Brand.** The website's palette, light and dark, with Bricolage Grotesque for the UI and Literata for coaching prose. Colour is never the only signal: verdicts always have a heading and an icon.
- **Native patterns.** iOS alerts for confirmations, a form sheet for sign-in with one-time-code autofill from Mail, the share sheet for export and data download, the Files picker for import, and the Keychain for the session token.
- **Onboarding** is one screen: what the app is, how a session works, your rating (sets the starting puzzle level, like the web's welcome card), and "Already use ChessRoads? Sign in".
- **Progress** adds a "Train your weakest" list: the 5 worst themes with at least 5 attempts, from review §5.5.
- **Left out on purpose:** the "Coming soon" course picker (review P3) and the sound toggle. Haptics replace sound and are a device-only setting. The synced `set.sound` value is kept untouched for the website.

### Microsoft sign-in: off in v1.0

Email codes work today with no setup. Microsoft is built into the backend, but switching it on in the app needs two things first:

1. **An Entra redirect URI for the app.** In the `ChessRoads` app registration, add **Mobile and desktop applications** with a redirect such as `chessroads://auth`. The web flow's implicit `id_token` redirect doesn't apply to apps. Use the authorization code flow with PKCE (`expo-auth-session`) and send the resulting `id_token` plus nonce to `/api/auth/oidc`, unchanged.
2. **App Store guideline 4.8.** An app that offers a third-party login such as Microsoft must also offer an equivalent privacy-focused option. In practice that means Sign in with Apple, which needs a `verifyApple` in `backend/src/lib/idp.ts` and an `apple:<sub>` identity type.

Until then, `extra.microsoftSignIn` in `app.json` stays `false`. People who signed up on the web with Microsoft and a personal account can still sign in here with an emailed code to the same address: identities are linked by verified email.

## Run it

You don't need a Mac. Development runs in **Expo Go** on an iPhone. Every module the app uses is included in Expo Go. Expo Go must be the SDK 58 version from the App Store. If your copy only supports an older SDK, update it. If no SDK 58 Expo Go is available, use a development build instead: `npx eas-cli@latest build --platform ios --profile development` after adding `expo-dev-client`.

```bash
cd mobile
npm install
npm start          # scan the QR code with the iPhone camera, which opens it in Expo Go
npm test           # parity with the website
npm run typecheck
```

After changing content in `../index.html`:

```bash
node ../tools/validate-content.mjs   # the website's content checker
npm run content                      # regenerate src/content/*.json and assets/engine/engine.html
npm test
```

### SDK 58 notes

- `File.write()` is async in SDK 58. The export and data-download code awaits it.
- iOS 26+ stack headers are transparent by default in SDK 58. The root stack sets `headerTransparent: false`, so trainer screens lay out below a solid header in the app's colours.
- React Native 0.88 uses the strict TypeScript API. Refs use `ScrollViewInstance` and `TextInputInstance`, and the engine's WebView is typed `WebView<object>`.
- When this upgrade was made, Expo's version list named `expo@58.1.1`, `expo-file-system@58.0.16` and `expo-router@58.0.34`, but npm only had one patch lower. `package.json` uses tilde ranges, so run `npx expo install --fix` once those are published to clear the `expo-doctor` warning.

To try a local backend, set `extra.apiBase` in `app.json` to your machine's address (for example `http://192.168.1.20:7071/api`). The phone can't reach `localhost`.

## Release

Builds run in the cloud with EAS, so this also works from Windows:

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile preview      # install on registered devices
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios
```

You'll need an Apple Developer account. EAS creates the certificates and provisioning profiles. Bundle ID: `io.github.anandd512.chessroads`. Change it before the first build if you prefer another.

**App Store checklist**

- **Privacy policy URL:** `https://anandd512.github.io/chessroads/privacy.html`, which now has an iPhone and iPad app section.
- **App Privacy labels:** email address, and "other user content" (training progress), linked to the user, used for app functionality only. No tracking.
- **Account deletion (5.1.1(v)):** in the app, under You › Account › Delete account.
- **Encryption:** `usesNonExemptEncryption: false`, because the app only uses HTTPS.
- **Licences:** Stockfish is GPLv3. The About screen credits it and links to the source code, and the whole project is public on GitHub. Keep it that way. Puzzles are CC0 (Lichess), and the fonts are SIL OFL.
- **Screenshots:** Today, a puzzle with a refutation arrow, the opening trainer, an endgame drill, and Progress, in light and dark.

## Layout

```
src/app/            Screens (Expo Router). (tabs)/ holds Today, Train, Progress and You (Train shows src/ui/train: Tactics, Openings, Lessons)
src/lib/chess.ts    Chess rules (port of the web core)
src/lib/content.ts  Typed content and the lazily loaded encyclopedia
src/lib/progress.ts Progress document: blank, migrate, mergeState (ports)
src/lib/training.ts Plan, sessions, spaced repetition, puzzle rating (ports)
src/lib/store.ts    The one in-memory copy, persisted to AsyncStorage under 'chessroads_v1'
src/lib/account.ts  API client, sign-in, sync, account management
src/lib/engine.tsx  Stockfish in a hidden WebView
src/ui/             Design tokens, components, board, opening trainer
scripts/            Content and engine extraction
tests/parity.mjs    Website and app parity checks
```

## Roadmap after v1.0

1. Sign in with Apple and Microsoft (see above).
2. A `platform` field on funnel events, so web and app sign-ins can be compared (needs a small backend change).
3. Daily reminder notifications and a streak, from the review's motivation findings.
4. Home screen widget: "Up next" and the week's checkpoint.
5. Graduated hints and an unrated practice mode, from review §5.2. Ship them on web and app together so behaviour stays the same.
