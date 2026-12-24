# Bluff — Mobile-First Multiplayer Card Game

A room-based, real-time multiplayer **Bluff** card game designed for workplace breaks and office-wide tournaments. Players join from their phone browsers via an invite link, 6-character room code, or scannable QR code.

## Tech Stack
- **Framework:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Auth:** Firebase Authentication (Google OAuth)
- **Realtime State & Presence:** Firebase Realtime Database (`onDisconnect()`, `runTransaction()`, server timestamps)
- **QR Code:** `qrcode.react`
- **Hosting:** Vercel

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure Firebase:**
   - Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com).
   - Enable **Authentication → Sign-in method → Google**.
   - Create a **Realtime Database** instance and deploy the rules from `database.rules.json`.
   - Copy `.env.example` to `.env.local` and fill in your Firebase web app credentials:
     ```bash
     cp .env.example .env.local
     ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Deploy to Vercel:**
   - Push to GitHub and import into Vercel.
   - Add all `NEXT_PUBLIC_FIREBASE_*` environment variables in Vercel Project Settings.
   - Add your Vercel production domain to Firebase **Authentication → Settings → Authorized domains**.

## Authentication & Protected Routes
- All room links (`/room/[code]`) require Google OAuth.
- Unauthenticated visitors are redirected to `/login?redirect=/room/[code]`, signed in with Google, and redirected straight back into the room lobby.

## Realtime Database Schema
```text
rooms/
  {roomCode}/
    meta/                 # code, leaderUid, createdAt, status, roundNumber, finalWinnerUid
    config/               # maxParticipants (3–64), mode, deckCount (1–6 | 'auto'), includeJokers
    players/{uid}/        # displayName, photoURL, online, joinedAt, lastSeen, tableId, eliminated
    spectators/{uid}/     # spectator presence records
    tournament/           # roundNumber, podIds, advancingUids, eliminatedUids, championUid
    reactions/{id}/       # live spectator emoji reactions
    tables/{tableId}/
      state/              # phase, turnOrder, activeTurnUid, targetRank, timers, winners, lastReveal
      centerPile/         # face-down cards in center pile
      lastPlay/           # metadata + played cards (hidden from UI until reveal)
      challengeLock/      # atomic challengerUid lock
      playerCardCounts/   # public card counts per player
      privateHands/{uid}/ # private hand (read-restricted to auth.uid === $uid)
```

## Atomic Bluff Challenge Lock
When a player plays cards, the table enters `challenge_window` for 5 seconds. Every other player sees a prominent **CALL BLUFF!** button. Tapping it executes a Firebase `runTransaction()` on `tables/{tableId}/challengeLock`:
- If `challengerUid` is already set, the transaction aborts immediately.
- Only the first player to commit becomes the `challengerUid`, eliminating race conditions across simultaneous phone taps.

## Tournament Pod Scaling
When the leader selects **Tournament** mode:
- Players are split into balanced pods of **4–6 players** (`createTournamentPods`).
- Each pod runs in parallel with its own `tableId`, turn state, and deck pool (using the leader's `deckCount` or `Auto`, which scales decks to roughly 8–15 cards per player).
- The first **2 players** to empty their hands at each pod advance to the next round and are regrouped into new pods until a single Final Table crowns the champion.
- Eliminated players stay in the room as Spectators who can watch live reveals and send quick emoji reactions.

## Security Rules & Privacy Trade-offs
- **Private Hands:** `database.rules.json` enforces `auth.uid === $uid` on `privateHands/{uid}` reads, so players can never inspect opponents' hands directly.
- **Leader-Only Config:** Only `leaderUid` can modify `rooms/{roomCode}/config`.
- **Automatic Leader Handoff:** If the lobby leader disconnects, the earliest-joined online player automatically takes over `leaderUid`.
- **Client-Driven Game Engine Trade-off:** Because this app targets a zero-backend Vercel + Firebase Spark deployment, game state transitions (playing, revealing, round advancement) run from authenticated clients rather than Cloud Functions. For competitive/high-stakes tournaments, moving `playCards`, `callBluff`, and `dealCards` into Firebase Cloud Functions (Admin SDK) is the recommended next step to prevent client-side tampering.
