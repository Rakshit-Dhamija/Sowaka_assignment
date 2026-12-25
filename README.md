# Bluff: Multiplayer Card Game

A mobile-first, room-based multiplayer **Bluff** card game built for workplace breaks and office tournaments. Players join from phone browsers via link, 6-character code, or QR code.

## Architecture
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS v3, `qrcode.react`.
- **Auth:** Firebase Authentication (Google OAuth). Protected `/room/[code]` routes redirect to `/login?redirect=/room/[code]`.
- **Realtime Backend:** Firebase Realtime Database (persistent WebSockets `wss://` in `asia-southeast1`) with `onDisconnect()` presence and `runTransaction()` locks.
- **Hosting:** Netlify (requires all 7 `NEXT_PUBLIC_FIREBASE_*` keys and `SECRETS_SCAN_ENABLED=false` since client Firebase keys are public by design).

### Why Firebase Over Supabase or Socket.IO
- **vs. Supabase:** Native `onDisconnect()` presence and `runTransaction()` locking with no SQL RPC setup.
- **vs. Socket.IO / Node Server:** Netlify serverless hosting cannot hold custom WebSockets open. Firebase provides managed WebSockets with zero backend server maintenance.

## Scalability
- **Up to 64 Players per Room:** Tournament Mode automatically splits players into balanced parallel pods of **4 to 6 players** (`3-6` = 1 table, `7-12` = 2 tables, `13-18` = 3 tables, up to 11 tables).
- **Isolated Table State:** Each pod writes only to `tables/{tableId}`, preventing cross-table write contention.
- **Client-Side Offloading:** Shuffling, rendering, and `localStorage` recent-room history (`/recent`) run on the client to keep database reads minimal.
- **Future Scaling Path:** For competitive or 100+ player rooms, move `playCards`, `callBluff`, and dealing into Firebase Cloud Functions or a dedicated Node.js WebSocket server.

## Resources & Response Time
- **Database Region:** `asia-southeast1` (Singapore), keeping latency low for users in India and SEA.
- **Typical Response Time:**
  - Lobby presence, plays, and reactions: **~40-120 ms** over Firebase WebSockets.
  - Atomic `CALL BLUFF!` lock (`runTransaction`): **~60-150 ms** (first tap wins).
  - UI countdown sync: local 250 ms tick (zero extra network polling).
- **Resource Footprint:** Runs cleanly on the **Firebase Spark (free) tier** and **Netlify free tier**. Each room stores only compact JSON state and private card arrays.

## Room Flow & Controls
- **Home (`/`):** Create room, join by 6-character code, or open **Recent Games & Rejoin** (`/recent`).
- **Leader Controls (Lobby):**
  - Max Participants: `3` to `64` (minimum locked to live online player count).
  - Mode: `Classic` (1 table) or `Tournament` (4-6 player pods).
  - Decks: `1-6` or `Auto` (scales by joined players to target ~8-15 cards each).
  - Turn Timer: `Off` (no limit), `10s`, `15s`, `20s`, `30s`, or `45s`.
  - Include Jokers (wild cards during bluff checks).
  - Start requires at least **3 online players**.
- **Presence & Spectators:** Leaving or disconnecting in the lobby hides offline users and passes `leaderUid` to the next earliest online player (spectators can never become leader). Late joiners enter as spectators and see a **Join as Player** button if a lobby slot opens.

## Game Rules
- **Objective:** Be the first to empty your hand.
- **Turn:** On an empty pile, play **1 to `decks x 4` cards** face-down and declare a Rank (`A, 2-10, J, Q, K`). Otherwise play matching claims or **Pass**. Disconnected players auto-skip immediately.
- **Challenge (5s):** Anyone else can tap **CALL BLUFF!** First tap locks the challenge atomically.
- **Reveal (4s):**
  - **Lie:** Active player picks up the entire pile; challenger starts fresh.
  - **Truth:** Challenger picks up the entire pile; active player starts fresh.
- **Consecutive Passes:** If everyone else passes, the pile is discarded and the last player starts fresh.
- **Winning:** Empty your hand and survive the 5s Challenge Window (or a false challenge).

## Security Rules (`database.rules.json`)
- Auth required for all room reads and writes.
- Private hands (`privateHands/{uid}`) are readable only by `auth.uid === $uid`.
- When losing a bluff, the loser's own client claims `pendingPile` into their private hand.
- Only `leaderUid` can edit room `config`.

## Setup
```bash
npm install
cp .env.example .env.local   # Add your 7 NEXT_PUBLIC_FIREBASE_* keys
npm run dev
```
Publish `database.rules.json` in **Firebase Console > Realtime Database > Rules** and add your deployment domain under **Authentication > Settings > Authorized domains**.
