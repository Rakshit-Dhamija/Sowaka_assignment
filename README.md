# Bluff — Mobile-First Multiplayer Card Game

A mobile-first, room-based real-time multiplayer **Bluff** card game built for workplace breaks and office-wide tournaments. Players join from their phone browsers using an invite link, 6-character room code, or scannable QR code.

---

## 1. Tech Stack & Architecture Choices

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router) + TypeScript | Clean file-based routing (`/`, `/login`, `/recent`, `/room/[code]`) and strict type safety across the game engine. |
| **Styling** | Tailwind CSS v3 | Fast, mobile-first dark-mode UI that builds reliably with Next.js Webpack on Node 20+. |
| **Authentication** | Firebase Auth (Google OAuth) | Zero password management, instant avatar/display name pull, and easy domain allow-listing for Netlify/Vercel. |
| **Realtime Sync** | Firebase Realtime Database | Uses persistent WebSockets (`wss://`) under the hood with native `onDisconnect()` presence tracking and `runTransaction()` atomic locks—ideal for serverless hosting with no backend server to maintain. |
| **QR Codes** | `qrcode.react` | Crisp SVG QR codes generated client-side in the lobby for instant phone joining. |
| **Hosting** | Netlify | Zero-config Next.js deployment with environment variables configured in the Netlify dashboard (`SECRETS_SCAN_ENABLED=false` because `NEXT_PUBLIC_FIREBASE_*` client keys are intentionally bundled for the browser). |

### Why Firebase Over Supabase or a Custom WebSocket Server?
- **vs. Supabase:** Firebase RTDB includes native server-side `onDisconnect()` presence handling and `runTransaction()` locking out of the box without needing custom SQL RPC functions or Presence channel timeouts.
- **vs. Custom Socket.IO / Node Server:** Netlify serverless hosting cannot keep long-lived custom WebSockets open. Firebase gives us real-time WebSocket sync without operating a separate backend host. *(Trade-off: for high-stakes competitive tournaments, moving `playCards`, `callBluff`, and dealing into server-authoritative Cloud Functions or a dedicated Socket.IO server is the recommended next step.)*

---

## 2. Authentication & Room Flow
- **Mandatory Google OAuth:** All `/room/[code]` routes are protected. Unauthenticated users are redirected to `/login?redirect=/room/[code]` and sent straight back into the room after signing in.
- **Home Screen (`/`):** Create a new room, join via a 6-character uppercase room code, or open **Recent Games & Rejoin** (`/recent`).
- **Recent Games (`/recent`):** Reads your last 10 rooms from `localStorage` and fetches live Firebase status (`In Lobby`, `In Progress`, `Finished`, or `Closed`) so players can jump back in after a refresh or phone lock.
- **Lobby Controls (Room Leader only):**
  - **Max Participants:** `3` to `64` (locked to at least the live online player count).
  - **Game Mode:** `Classic` (single table) or `Tournament` (auto-splits into balanced pods of 4–6 players).
  - **Number of Decks:** `1–6` standard 52-card decks, or `Auto` (scales by joined player count to target ~8–15 cards per player).
  - **Time per Turn:** `Off` (No Limit), `10s`, `15s`, `20s`, `30s`, or `45s`.
  - **Include Jokers:** Optional toggle making Jokers wild cards during bluff checks.
  - **Start Game:** Requires at least **3 online players**.
- **Leader Handoff & Spectators:**
  - If the Room Leader leaves or disconnects (in the lobby or mid-game), `leaderUid` transfers automatically to the next earliest-joined online player. Spectators can **never** become Room Leader.
  - Latecomers to a full room or an already-started game join as **Spectators** (who can watch live reveals and send emoji reactions). If a lobby slot opens up, spectators see a one-tap **Join as Player** button.

---

## 3. Game Rules ("Bluff")
- **Objective:** Be the first player to empty your hand.
- **Dealing:** Selected decks are shuffled together (`deckCount * 52`, plus 2 Jokers per deck if enabled) and dealt evenly. Leftover cards start face-down in the center pile.
- **Active Turn (`playing`):**
  - When the pile is **empty**, select **1 to `decks × 4` cards** (e.g., 1–4 with 1 deck, 1–8 with 2 decks) and declare a **Rank** (`A, 2–10, J, Q, K`).
  - When a pile **exists**, either play cards claiming they match the current **Target Rank**, or tap **Pass**.
  - Disconnected players auto-skip immediately so they never stall the table. When a turn timer is set (not `Off`), expiring also auto-passes.
- **Challenge Window (`challenge_window`, 5s):**
  - Everyone else sees **CALL BLUFF!** for 5 seconds.
  - An atomic Firebase `runTransaction()` lock on `challengeLock` ensures **only the first player** to tap becomes the `challengerUid`.
- **Reveal & Resolution (`reveal`, 4s):**
  - Played cards flip face-up for everyone.
  - **LIE** (any card does not match, ignoring wild Jokers): the **Active Player** picks up the entire center pile; the **Challenger** starts a new empty pile.
  - **TRUE** (all cards match): the **Challenger** picks up the entire center pile; the **Active Player** starts a new empty pile.
  - To preserve private-hand security rules, the loser's own client claims `pendingPile` into their own `privateHands/{uid}` node.
- **Consecutive Passes:** If every active player except the last person who played passes in a row, the center pile is discarded and that player starts fresh with any Rank.
- **Winning:** Play your last card(s) and survive the 5-second Challenge Window (or survive a false challenge).

---

## 4. Tournament Mode Scaling
`createTournamentPods()` splits joined players into balanced tables of **4–6 players**:

| Joined Players | Tables (Pods) | Players / Table |
| :--- | :--- | :--- |
| 3 – 6 | 1 Table | 3 – 6 |
| 7 – 12 | 2 Tables | 4 – 6 |
| 13 – 18 | 3 Tables | 4 – 6 |
| 19 – 24 | 4 Tables | 5 – 6 |
| Up to 64 | Up to 11 Tables | 5 – 6 |

The first **2 players** to finish at each pod advance and are automatically regrouped into new pods until a single Final Table crowns the champion. Eliminated players remain in the room as **Spectators**.

---

## 5. Realtime Database Schema & Security
```text
rooms/{roomCode}/
  meta/                 # code, leaderUid, createdAt, status, roundNumber, finalWinnerUid
  config/               # maxParticipants (3–64), mode, deckCount (1–6 | 'auto'), includeJokers, turnDurationSec
  players/{uid}/        # displayName, photoURL, online, joinedAt, lastSeen, tableId, eliminated
  spectators/{uid}/     # spectator presence records
  tournament/           # roundNumber, podIds, advancingUids, eliminatedUids, championUid
  reactions/{id}/       # live emoji reactions
  tables/{tableId}/
    state/              # phase, turnOrder, activeTurnUid, targetRank, timers, winners, lastReveal
    centerPile/         # face-down center pile cards
    lastPlay/           # metadata + played cards
    challengeLock/      # atomic challengerUid lock
    playerCardCounts/   # public card counts per player
    privateHands/{uid}/ # private hand (read-locked to auth.uid === $uid)
```

- Security rules live in [database.rules.json](database.rules.json).
- Players can **only read their own hand** (`privateHands/{uid}`), never opponents' hands.
- Only `leaderUid` can modify room `config`.

---

## 6. Local Setup
```bash
npm install
cp .env.example .env.local   # Add your 7 NEXT_PUBLIC_FIREBASE_* keys
npm run dev
```

Deploy `database.rules.json` to **Firebase Console → Realtime Database → Rules** and add your deployment domain under **Firebase Console → Authentication → Settings → Authorized domains**.
