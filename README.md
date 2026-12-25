# Bluff: Multiplayer Card Game

Mobile-first, real-time multiplayer **Bluff** for workplace breaks and office tournaments. Join by link, 6-char code, or QR code.

## Architecture

```mermaid
flowchart LR
    P["Phone / Browser (Next.js + Tailwind)"] -->|Google OAuth| A["Firebase Auth"]
    P <-->|Scoped WebSockets wss://| D["Firebase Realtime DB (asia-southeast1)"]
    P -->|Static / SSR| N["Netlify Hosting"]
```

- **Why Firebase:** Native `onDisconnect()` presence, `.info/serverTimeOffset` clock sync, and `runTransaction()` atomic locks with zero backend server to maintain.
- **No Redis needed:** Firebase RTDB already handles live pub/sub, locks, and presence over WebSockets.

## Game Flow

```mermaid
flowchart LR
    L["Lobby (QR / Code / Theme)"] --> D["Deal to Online Players"]
    D --> T["Play 1 to decks x 4 or Pass"]
    T --> C["5s to call bluff (atomic lock)"]
    C -->|No Call| T
    C -->|Challenged| R["4s Face-Off Reveal"]
    R -->|Bluff| LP["Liar Takes Pile"]
    R -->|True| CP["Challenger Takes Pile"]
    LP --> T
    CP --> T
```

## Key Features
- **Oval Poker Table & Themes:** Players sit around the rim of an oval table. The host picks the felt in the lobby: **Crimson**, **Emerald**, **Navy**, or **Gold**.
- **End-of-Game Stats:** Results screen shows each player's personal breakdown (bluffs caught, times caught lying, wrong calls) tracked live with no extra database writes.
- **Interactive Tutorial (`/demo`):** 8-step no-login guided game on the same oval poker table with captions that say what to do next and custom sounds.
- **Custom Web Audio Sounds:** Distinct synthesized sounds for toggles, card clicks, play, pass, start game, calling bluff, a true claim, and a lie, with a remembered mute toggle (`localStorage`).
- **Recent Games (`/recent`):** One-tap rejoin showing live status (`In the lobby`, `Playing now`, `Finished`).
- **Leader Controls:** Max players `3-64` (locked to live count), `One table` or `Tournament`, `1-6` or `Auto` decks, turn timer (`Off`, `10s-45s`), wild Jokers toggle.
- **Leader Handoff & Spectators:** Offline/departed leaders pass the crown automatically. Spectators can never become leader and can join if a lobby slot opens.

## Scalability (Tournament Pods)

| Joined Players | Tables (Pods) | Players / Table |
| :--- | :--- | :--- |
| 3 - 6 | 1 | 3 - 6 |
| 7 - 12 | 2 | 4 - 6 |
| 13 - 18 | 3 | 4 - 6 |
| Up to 64 | Up to 11 | 5 - 6 |

Each pod writes only to `tables/{tableId}`, isolating traffic across tables.

## Resources & Response Time

| Metric | Detail |
| :--- | :--- |
| **Region** | `asia-southeast1` (Singapore) |
| **Live updates** | ~40-120 ms (WebSockets) |
| **Atomic Bluff lock** | ~60-150 ms (`runTransaction`) |
| **Clock sync** | `.info/serverTimeOffset` |
| **Hosting cost** | Firebase Spark + Netlify free tiers |

## Security (`database.rules.json`)
- Google OAuth required for all room reads/writes.
- **No cascading read on `rooms/$roomCode`:** clients subscribe only to public subtrees (`meta`, `config`, `players`, `spectators`, `tournament`, `reactions`, and public table fields).
- **Private hands (`privateHands/{uid}`):** readable only by `auth.uid === $uid`.
- **Open-redirect protection:** `/login?redirect=` accepts only single-leading-slash relative paths.
- Only `leaderUid` edits room `config` (including `tableTheme` and `turnDurationSec`).

## Setup
```bash
npm install
cp .env.example .env.local   # Add 7 NEXT_PUBLIC_FIREBASE_* keys
npm run dev
```
For Netlify: add all 7 env keys + `SECRETS_SCAN_ENABLED=false`, publish `database.rules.json`, and add your domain under Firebase **Authentication > Settings > Authorized domains**.
