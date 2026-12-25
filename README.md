# Bluff: Multiplayer Card Game

Mobile-first, real-time multiplayer **Bluff** for workplace breaks and office tournaments. Join by link, 6-char code, or QR code.

## Architecture

```mermaid
flowchart LR
    P["Phone / Browser (Next.js + Tailwind)"] -->|Google OAuth| A["Firebase Auth"]
    P <-->|WebSockets wss://| D["Firebase Realtime DB (asia-southeast1)"]
    P -->|Static / SSR| N["Netlify Hosting"]
```

- **Why Firebase:** Native `onDisconnect()` presence and `runTransaction()` atomic locks with zero backend server to maintain.
- **No Redis needed:** Firebase RTDB already handles live pub/sub, locks, and presence over WebSockets.

## Game Flow

```mermaid
flowchart LR
    L["Lobby (QR / Code)"] --> D["Deal Cards"]
    D --> T["Play 1 to decks x 4 or Pass"]
    T --> C["5s CALL BLUFF! (atomic lock)"]
    C -->|No Call| T
    C -->|Challenged| R["4s Reveal"]
    R -->|Lie| LP["Liar Takes Pile"]
    R -->|Truth| CP["Challenger Takes Pile"]
    LP --> T
    CP --> T
```

## Key Features
- **Interactive Tutorial (`/demo`):** 8-step no-login guided game with hovering coach bubbles (declare rank, honest play, pass, bluff, catch lie, false call penalty).
- **Recent Games (`/recent`):** One-tap rejoin showing live status (`In Lobby`, `In Progress`, `Finished`).
- **Leader Controls:** Max players `3-64` (locked to live count), `Classic` or `Tournament` mode, `1-6` or `Auto` decks, optional turn timer (`Off` to `45s`), wild Jokers toggle.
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
| **Hosting cost** | Firebase Spark + Netlify free tiers |

## Security (`database.rules.json`)
- Google OAuth required for all room reads/writes.
- Private hands (`privateHands/{uid}`) readable only by the owner.
- Only `leaderUid` edits room `config`.

## Setup
```bash
npm install
cp .env.example .env.local   # Add 7 NEXT_PUBLIC_FIREBASE_* keys
npm run dev
```
For Netlify: add all 7 env keys + `SECRETS_SCAN_ENABLED=false`, publish `database.rules.json`, and add your domain under Firebase **Authentication > Settings > Authorized domains**.
