import {
  ref,
  set,
  get,
  update,
  push,
  onDisconnect,
  runTransaction,
  serverTimestamp,
  onValue,
  Unsubscribe,
} from "firebase/database";
import { User } from "firebase/auth";
import { db } from "@/lib/firebase";
import {
  Card,
  CHALLENGE_WINDOW_MS,
  DeclaredRank,
  PlayerProfile,
  REVEAL_DURATION_MS,
  RevealResult,
  RoomConfig,
  RoomData,
  TableData,
  TableState,
  TURN_DURATION_MS,
} from "@/types/game";
import {
  createTournamentPods,
  dealCards,
  evaluateBluff,
  findNextLeader,
  generateRoomCode,
  getNextTurnUid,
  sortHand,
} from "@/lib/bluffEngine";

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  maxParticipants: 12,
  mode: "classic",
  deckCount: "auto",
  includeJokers: false,
  turnDurationSec: 20,
};

let serverTimeOffsetMs = 0;
if (typeof window !== "undefined") {
  onValue(ref(db, ".info/serverTimeOffset"), (snap) => {
    const val = snap.val();
    if (typeof val === "number") {
      serverTimeOffsetMs = val;
    }
  });
}

function getServerNow(): number {
  return Date.now() + serverTimeOffsetMs;
}

function getTurnExpiresAt(turnDurationSec?: number, now = getServerNow()): number | null {
  const sec = turnDurationSec ?? 20;
  if (sec <= 0) return null;
  return now + sec * 1000;
}

export async function createRoom(user: User): Promise<string> {
  const code = generateRoomCode();
  const now = Date.now();
  const profile: PlayerProfile = {
    uid: user.uid,
    displayName: user.displayName || "Player",
    photoURL: user.photoURL || "",
    email: user.email || "",
    online: true,
    joinedAt: now,
    lastSeen: now,
    isSpectator: false,
  };

  const writePromise = update(ref(db, `rooms/${code}`), {
    meta: {
      code,
      leaderUid: user.uid,
      createdAt: serverTimestamp(),
      status: "lobby",
      roundNumber: 0,
      finalWinnerUid: null,
    },
    config: DEFAULT_ROOM_CONFIG,
    [`players/${user.uid}`]: profile,
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(
      () =>
        reject(
          new Error(
            "Database request timed out. Check your Firebase Realtime Database URL and rules in .env.local."
          )
        ),
      10000
    )
  );

  await Promise.race([writePromise, timeoutPromise]);

  return code;
}

export type JoinRoomResult =
  | { status: "joined" }
  | { status: "rejoined" }
  | { status: "full" }
  | { status: "spectator" }
  | { status: "not_found" };

export async function joinRoom(
  roomCode: string,
  user: User,
  asSpectator = false
): Promise<JoinRoomResult> {
  const code = roomCode.toUpperCase();
  const [metaSnap, configSnap, playersSnap] = await Promise.all([
    get(ref(db, `rooms/${code}/meta`)),
    get(ref(db, `rooms/${code}/config`)),
    get(ref(db, `rooms/${code}/players`)),
  ]);

  if (!metaSnap.exists()) {
    return { status: "not_found" };
  }

  const meta = metaSnap.val() as RoomData["meta"];
  const config = (configSnap.exists()
    ? configSnap.val()
    : DEFAULT_ROOM_CONFIG) as RoomData["config"];
  const players = (playersSnap.exists()
    ? playersSnap.val()
    : {}) as Record<string, PlayerProfile>;
  const existingPlayer = players[user.uid];

  if (existingPlayer) {
    await update(ref(db, `rooms/${code}/players/${user.uid}`), {
      online: true,
      lastSeen: serverTimestamp(),
      displayName: user.displayName || existingPlayer.displayName,
      photoURL: user.photoURL || existingPlayer.photoURL,
    });
    return { status: "rejoined" };
  }

  if (asSpectator || meta.status !== "lobby") {
    const spectatorProfile: PlayerProfile = {
      uid: user.uid,
      displayName: user.displayName || "Spectator",
      photoURL: user.photoURL || "",
      online: true,
      joinedAt: Date.now(),
      lastSeen: Date.now(),
      isSpectator: true,
    };
    await set(
      ref(db, `rooms/${code}/spectators/${user.uid}`),
      spectatorProfile
    );
    return { status: "spectator" };
  }

  const currentOnlineCount = Object.values(players).filter(
    (p) => p && p.uid && p.displayName && p.online && !p.isSpectator
  ).length;
  if (currentOnlineCount >= config.maxParticipants) {
    return { status: "full" };
  }

  const profile: PlayerProfile = {
    uid: user.uid,
    displayName: user.displayName || "Player",
    photoURL: user.photoURL || "",
    email: user.email || "",
    online: true,
    joinedAt: Date.now(),
    lastSeen: Date.now(),
    isSpectator: false,
  };

  await set(ref(db, `rooms/${code}/players/${user.uid}`), profile);
  return { status: "joined" };
}

export function attachPresence(
  roomCode: string,
  uid: string,
  isSpectator: boolean
): Unsubscribe {
  const code = roomCode.toUpperCase();
  const basePath = isSpectator
    ? `rooms/${code}/spectators/${uid}`
    : `rooms/${code}/players/${uid}`;
  const connectedRef = ref(db, ".info/connected");

  return onValue(connectedRef, (snap) => {
    if (snap.val() === true) {
      const onlineRef = ref(db, `${basePath}/online`);
      const lastSeenRef = ref(db, `${basePath}/lastSeen`);
      onDisconnect(onlineRef).set(false);
      onDisconnect(lastSeenRef).set(serverTimestamp());
      set(onlineRef, true);
      set(lastSeenRef, serverTimestamp());
    }
  });
}

export async function updateRoomConfig(
  roomCode: string,
  partial: Partial<RoomConfig>
): Promise<void> {
  await update(ref(db, `rooms/${roomCode.toUpperCase()}/config`), partial);
}

export async function switchSpectatorToPlayer(
  roomCode: string,
  user: User
): Promise<boolean> {
  const code = roomCode.toUpperCase();
  const [metaSnap, configSnap, playersSnap] = await Promise.all([
    get(ref(db, `rooms/${code}/meta`)),
    get(ref(db, `rooms/${code}/config`)),
    get(ref(db, `rooms/${code}/players`)),
  ]);
  if (!metaSnap.exists()) return false;
  const meta = metaSnap.val() as RoomData["meta"];
  if (meta.status !== "lobby") return false;
  const config = (configSnap.exists()
    ? configSnap.val()
    : DEFAULT_ROOM_CONFIG) as RoomData["config"];
  const players = (playersSnap.exists()
    ? playersSnap.val()
    : {}) as Record<string, PlayerProfile>;

  const currentCount = Object.values(players).filter(
    (p) => p && p.uid && p.displayName && p.online && !p.isSpectator
  ).length;
  if (currentCount >= config.maxParticipants) return false;

  const now = Date.now();
  await update(ref(db, `rooms/${code}`), {
    [`spectators/${user.uid}`]: null,
    [`players/${user.uid}`]: {
      uid: user.uid,
      displayName: user.displayName || "Player",
      photoURL: user.photoURL || "",
      email: user.email || "",
      online: true,
      joinedAt: now,
      lastSeen: now,
      isSpectator: false,
    },
  });
  return true;
}

export async function leaveRoom(
  roomCode: string,
  room: RoomData,
  uid: string,
  isSpectator: boolean
): Promise<void> {
  const code = roomCode.toUpperCase();
  if (isSpectator) {
    await set(ref(db, `rooms/${code}/spectators/${uid}`), null);
    return;
  }

  const updates: Record<string, unknown> = {
    [`players/${uid}`]: null,
  };

  if (room.meta.leaderUid === uid) {
    const nextLeaderUid = findNextLeader(room.players, uid);
    if (nextLeaderUid) {
      updates["meta/leaderUid"] = nextLeaderUid;
    }
  }

  await update(ref(db, `rooms/${code}`), updates);
}

export async function transferLeadershipIfNeeded(
  roomCode: string,
  room: RoomData,
  myUid: string
): Promise<void> {
  if (room.spectators?.[myUid]) return;
  const leader = room.players?.[room.meta.leaderUid];
  if (leader && leader.online) return;

  const nextLeaderUid = findNextLeader(room.players, room.meta.leaderUid);
  if (nextLeaderUid && nextLeaderUid === myUid) {
    await update(ref(db, `rooms/${roomCode.toUpperCase()}/meta`), {
      leaderUid: nextLeaderUid,
    });
  }
}

export async function startGame(roomCode: string, room: RoomData): Promise<void> {
  const code = roomCode.toUpperCase();
  const activeUids = Object.values(room.players || {})
    .filter(
      (p) => p && p.uid && p.displayName && p.online && !p.isSpectator
    )
    .map((p) => p.uid);

  if (activeUids.length < 3) {
    throw new Error("At least 3 players are required to start the game.");
  }

  const isTournament = room.config.mode === "tournament";
  const pods = isTournament ? createTournamentPods(activeUids) : [activeUids];
  const advanceCount = isTournament && pods.length > 1 ? 2 : 1;
  const now = getServerNow();

  const tablesUpdate: Record<string, TableData> = {};
  const playerTableUpdates: Record<string, string | boolean | null> = {};

  pods.forEach((podUids, podIndex) => {
    const tableId = `r1_p${podIndex}`;
    const { hands, centerPile, turnOrder } = dealCards(
      podUids,
      room.config.deckCount,
      room.config.includeJokers
    );

    const playerCardCounts: Record<string, number> = {};
    for (const uid of turnOrder) {
      playerCardCounts[uid] = hands[uid].length;
      playerTableUpdates[`players/${uid}/tableId`] = tableId;
      playerTableUpdates[`players/${uid}/eliminated`] = false;
    }

    tablesUpdate[tableId] = {
      state: {
        tableId,
        podIndex,
        phase: "playing",
        turnOrder,
        activeTurnUid: turnOrder[0],
        lastPlayerUid: null,
        targetRank: null,
        consecutivePasses: 0,
        centerPileCount: centerPile.length,
        turnExpiresAt: getTurnExpiresAt(room.config.turnDurationSec, now),
        challengeExpiresAt: null,
        revealExpiresAt: null,
        winners: [],
        advanceCount,
        finishedAt: null,
        lastReveal: null,
        pendingWinUid: null,
      },
      centerPile,
      lastPlay: null,
      challengeLock: {
        challengerUid: null,
        challengerName: null,
        challengedAt: null,
      },
      playerCardCounts,
      privateHands: hands,
    };
  });

  const updates: Record<string, unknown> = {
    "meta/status": "playing",
    "meta/roundNumber": 1,
    "meta/finalWinnerUid": null,
    tournament: {
      roundNumber: 1,
      podIds: Object.keys(tablesUpdate),
      advancingUids: [],
      eliminatedUids: [],
      championUid: null,
      roundComplete: false,
    },
    ...playerTableUpdates,
  };

  for (const [tableId, tableData] of Object.entries(tablesUpdate)) {
    updates[`tables/${tableId}/state`] = tableData.state;
    updates[`tables/${tableId}/centerPile`] = tableData.centerPile ?? [];
    updates[`tables/${tableId}/lastPlay`] = tableData.lastPlay ?? null;
    updates[`tables/${tableId}/challengeLock`] = tableData.challengeLock ?? {
      challengerUid: null,
      challengerName: null,
      challengedAt: null,
    };
    updates[`tables/${tableId}/playerCardCounts`] =
      tableData.playerCardCounts ?? {};
    for (const [uid, hand] of Object.entries(tableData.privateHands || {})) {
      updates[`tables/${tableId}/privateHands/${uid}`] = hand;
    }
  }

  await update(ref(db, `rooms/${code}`), updates);
}

export async function playCards(
  roomCode: string,
  tableId: string,
  player: PlayerProfile,
  currentHand: Card[],
  selectedCards: Card[],
  declaredRank: DeclaredRank
): Promise<void> {
  const code = roomCode.toUpperCase();
  const basePath = `rooms/${code}/tables/${tableId}`;
  const stateSnap = await get(ref(db, `${basePath}/state`));
  if (!stateSnap.exists()) return;
  const state = stateSnap.val() as TableState;

  if (state.phase !== "playing" || state.activeTurnUid !== player.uid) return;

  const selectedIds = new Set(selectedCards.map((c) => c.id));
  const remainingHand = currentHand.filter((c) => !selectedIds.has(c.id));

  const pileSnap = await get(ref(db, `${basePath}/centerPile`));
  const existingPile: Card[] = pileSnap.exists() ? pileSnap.val() : [];
  const nextPile = [...existingPile, ...selectedCards];
  const now = getServerNow();

  const effectiveTarget = state.targetRank ?? declaredRank;

  const updates: Record<string, unknown> = {
    [`${basePath}/privateHands/${player.uid}`]: remainingHand,
    [`${basePath}/playerCardCounts/${player.uid}`]: remainingHand.length,
    [`${basePath}/centerPile`]: nextPile,
    [`${basePath}/lastPlay`]: {
      playerUid: player.uid,
      playerName: player.displayName,
      declaredRank: effectiveTarget,
      cardCount: selectedCards.length,
      cards: selectedCards,
      playedAt: now,
    },
    [`${basePath}/challengeLock`]: {
      challengerUid: null,
      challengerName: null,
      challengedAt: null,
    },
    [`${basePath}/state/phase`]: "challenge_window",
    [`${basePath}/state/targetRank`]: effectiveTarget,
    [`${basePath}/state/lastPlayerUid`]: player.uid,
    [`${basePath}/state/consecutivePasses`]: 0,
    [`${basePath}/state/centerPileCount`]: nextPile.length,
    [`${basePath}/state/turnExpiresAt`]: null,
    [`${basePath}/state/challengeExpiresAt`]: now + CHALLENGE_WINDOW_MS,
    [`${basePath}/state/revealExpiresAt`]: null,
    [`${basePath}/state/pendingWinUid`]:
      remainingHand.length === 0 ? player.uid : null,
  };

  await update(ref(db), updates);
}

export async function passTurn(
  roomCode: string,
  tableId: string,
  playerUid: string
): Promise<void> {
  const code = roomCode.toUpperCase();
  const basePath = `rooms/${code}/tables/${tableId}`;
  const stateSnap = await get(ref(db, `${basePath}/state`));
  if (!stateSnap.exists()) return;
  const state = stateSnap.val() as TableState;

  if (state.phase !== "playing" || state.activeTurnUid !== playerUid) return;

  const winners = state.winners || [];
  const activePlayers = state.turnOrder.filter(
    (uid) => !winners.includes(uid)
  );
  const nextPasses = state.consecutivePasses + 1;
  const now = getServerNow();

  // If every player except the last player who played has passed, clear center pile
  if (
    state.lastPlayerUid &&
    nextPasses >= Math.max(1, activePlayers.length - 1)
  ) {
    const starter = winners.includes(state.lastPlayerUid)
      ? getNextTurnUid(state.turnOrder, state.lastPlayerUid, winners)
      : state.lastPlayerUid;

    await update(ref(db, basePath), {
      centerPile: [],
      lastPlay: null,
      "state/targetRank": null,
      "state/centerPileCount": 0,
      "state/consecutivePasses": 0,
      "state/activeTurnUid": starter,
      "state/lastPlayerUid": null,
      "state/turnExpiresAt": now + TURN_DURATION_MS,
    });
    return;
  }

  const nextUid = getNextTurnUid(state.turnOrder, playerUid, winners);
  await update(ref(db, `${basePath}/state`), {
    activeTurnUid: nextUid,
    consecutivePasses: nextPasses,
    turnExpiresAt: now + TURN_DURATION_MS,
  });
}

/**
 * Atomic challenge lock using Firebase transaction so only the first player
 * to tap "CALL BLUFF!" becomes challengerUid.
 */
export async function callBluff(
  roomCode: string,
  tableId: string,
  challenger: PlayerProfile,
  includeJokers: boolean
): Promise<boolean> {
  const code = roomCode.toUpperCase();
  const basePath = `rooms/${code}/tables/${tableId}`;
  const lockRef = ref(db, `${basePath}/challengeLock`);

  const txResult = await runTransaction(lockRef, (current) => {
    if (current && current.challengerUid) {
      return; // Already claimed by someone else — abort transaction
    }
    return {
      challengerUid: challenger.uid,
      challengerName: challenger.displayName,
      challengedAt: Date.now(),
    };
  });

  if (!txResult.committed || !txResult.snapshot.val()) {
    return false;
  }

  const committedLock = txResult.snapshot.val() as {
    challengerUid: string;
    challengerName: string;
    challengedAt: number;
  };

  if (committedLock.challengerUid !== challenger.uid) {
    return false;
  }

  // Fetch state, lastPlay, and centerPile to resolve the bluff
  const [stateSnap, lastPlaySnap, pileSnap] = await Promise.all([
    get(ref(db, `${basePath}/state`)),
    get(ref(db, `${basePath}/lastPlay`)),
    get(ref(db, `${basePath}/centerPile`)),
  ]);

  if (!stateSnap.exists() || !lastPlaySnap.exists()) return false;
  const state = stateSnap.val() as TableState;
  const lastPlay = lastPlaySnap.val() as {
    playerUid: string;
    playerName: string;
    declaredRank: DeclaredRank;
    cards: Card[];
  };
  const pile: Card[] = pileSnap.exists() ? pileSnap.val() : [];

  const wasLie = evaluateBluff(
    lastPlay.cards,
    lastPlay.declaredRank,
    includeJokers
  );

  const loserUid = wasLie ? lastPlay.playerUid : challenger.uid;
  const loserName = wasLie ? lastPlay.playerName : challenger.displayName;
  const nextStarterUid = wasLie ? challenger.uid : lastPlay.playerUid;

  const currentLoserCount =
    (await get(ref(db, `${basePath}/playerCardCounts/${loserUid}`))).val() ||
    0;

  const now = getServerNow();
  const reveal: RevealResult & { pendingPile?: Card[] } = {
    declaredRank: lastPlay.declaredRank,
    playedCards: lastPlay.cards,
    activePlayerUid: lastPlay.playerUid,
    activePlayerName: lastPlay.playerName,
    challengerUid: challenger.uid,
    challengerName: challenger.displayName,
    wasLie,
    loserUid,
    loserName,
    nextStarterUid,
    pileSizePickedUp: pile.length,
    resolvedAt: now,
    pendingPile: pile,
  };

  let nextWinners = [...(state.winners || [])];
  // If falsely challenged on their final play, the active player wins immediately!
  if (!wasLie && state.pendingWinUid === lastPlay.playerUid) {
    if (!nextWinners.includes(lastPlay.playerUid)) {
      nextWinners.push(lastPlay.playerUid);
    }
  }

  await update(ref(db), {
    [`${basePath}/playerCardCounts/${loserUid}`]:
      currentLoserCount + pile.length,
    [`${basePath}/centerPile`]: [],
    [`${basePath}/state/phase`]: "reveal",
    [`${basePath}/state/centerPileCount`]: 0,
    [`${basePath}/state/lastReveal`]: reveal,
    [`${basePath}/state/revealExpiresAt`]: now + REVEAL_DURATION_MS,
    [`${basePath}/state/challengeExpiresAt`]: null,
    [`${basePath}/state/winners`]: nextWinners,
    [`${basePath}/state/pendingWinUid`]: null,
  });

  return true;
}

/**
 * Adds revealed pile cards to the current user's own private hand
 * (respects privateHands/$uid security rules).
 */
export async function claimPendingPile(
  roomCode: string,
  tableId: string,
  uid: string,
  currentHand: Card[],
  pendingPile: Card[]
): Promise<void> {
  const code = roomCode.toUpperCase();
  const basePath = `rooms/${code}/tables/${tableId}`;
  const updatedHand = sortHand([...currentHand, ...pendingPile]);
  await update(ref(db), {
    [`${basePath}/privateHands/${uid}`]: updatedHand,
    [`${basePath}/playerCardCounts/${uid}`]: updatedHand.length,
    [`${basePath}/state/lastReveal/pendingPile`]: null,
  });
}

export async function finalizeChallengeWindow(
  roomCode: string,
  tableId: string
): Promise<void> {
  const code = roomCode.toUpperCase();
  const basePath = `rooms/${code}/tables/${tableId}`;
  const stateSnap = await get(ref(db, `${basePath}/state`));
  if (!stateSnap.exists()) return;
  const state = stateSnap.val() as TableState;

  if (state.phase !== "challenge_window") return;
  const now = getServerNow();

  let nextWinners = [...(state.winners || [])];
  if (state.pendingWinUid && !nextWinners.includes(state.pendingWinUid)) {
    nextWinners.push(state.pendingWinUid);
  }

  if (nextWinners.length >= state.advanceCount) {
    await finishTable(code, tableId, nextWinners, state.turnOrder);
    return;
  }

  const nextUid = getNextTurnUid(
    state.turnOrder,
    state.activeTurnUid || state.turnOrder[0],
    nextWinners
  );

  await update(ref(db, `${basePath}/state`), {
    phase: "playing",
    activeTurnUid: nextUid,
    winners: nextWinners,
    pendingWinUid: null,
    challengeExpiresAt: null,
    turnExpiresAt: now + TURN_DURATION_MS,
  });
}

export async function finalizeRevealPhase(
  roomCode: string,
  tableId: string
): Promise<void> {
  const code = roomCode.toUpperCase();
  const basePath = `rooms/${code}/tables/${tableId}`;
  const stateSnap = await get(ref(db, `${basePath}/state`));
  if (!stateSnap.exists()) return;
  const state = stateSnap.val() as TableState;

  if (state.phase !== "reveal" || !state.lastReveal) return;
  const now = getServerNow();

  const nextWinners = [...(state.winners || [])];
  if (nextWinners.length >= state.advanceCount) {
    await finishTable(code, tableId, nextWinners, state.turnOrder);
    return;
  }

  const preferredStarter = state.lastReveal.nextStarterUid;
  const nextUid = nextWinners.includes(preferredStarter)
    ? getNextTurnUid(state.turnOrder, preferredStarter, nextWinners)
    : preferredStarter;

  await update(ref(db, `${basePath}/state`), {
    phase: "playing",
    targetRank: null,
    activeTurnUid: nextUid,
    lastPlayerUid: null,
    consecutivePasses: 0,
    revealExpiresAt: null,
    turnExpiresAt: now + TURN_DURATION_MS,
  });
}

async function finishTable(
  roomCode: string,
  tableId: string,
  winners: string[],
  turnOrder: string[]
): Promise<void> {
  const basePath = `rooms/${roomCode}/tables/${tableId}`;
  const eliminated = turnOrder.filter((uid) => !winners.includes(uid));

  const updates: Record<string, unknown> = {
    [`${basePath}/state/phase`]: "finished",
    [`${basePath}/state/winners`]: winners,
    [`${basePath}/state/finishedAt`]: getServerNow(),
    [`${basePath}/state/turnExpiresAt`]: null,
    [`${basePath}/state/challengeExpiresAt`]: null,
    [`${basePath}/state/revealExpiresAt`]: null,
  };

  for (const uid of eliminated) {
    updates[`rooms/${roomCode}/players/${uid}/eliminated`] = true;
  }

  await update(ref(db), updates);

  // Check if entire tournament round is complete using scoped public reads
  const [configSnap, tournamentSnap] = await Promise.all([
    get(ref(db, `rooms/${roomCode}/config`)),
    get(ref(db, `rooms/${roomCode}/tournament`)),
  ]);
  if (!configSnap.exists()) return;
  const config = configSnap.val() as RoomData["config"];
  const tournament = tournamentSnap.exists()
    ? (tournamentSnap.val() as NonNullable<RoomData["tournament"]>)
    : null;

  if (config.mode === "classic" || !tournament) {
    await update(ref(db, `rooms/${roomCode}/meta`), {
      status: "finished",
      finalWinnerUid: winners[0] || null,
    });
    return;
  }

  const podIds = tournament.podIds || [];
  const podStateSnaps = await Promise.all(
    podIds.map((pid) => get(ref(db, `rooms/${roomCode}/tables/${pid}/state`)))
  );
  const podStates = podStateSnaps
    .filter((s) => s.exists())
    .map((s) => s.val() as TableState);

  const allFinished =
    podStates.length === podIds.length &&
    podStates.every((st) => st.phase === "finished");

  if (!allFinished) return;

  const allAdvancing = podStates.flatMap((st) => st.winners || []);

  if (podIds.length === 1 || allAdvancing.length <= 1) {
    await update(ref(db, `rooms/${roomCode}`), {
      "meta/status": "finished",
      "meta/finalWinnerUid": allAdvancing[0] || winners[0] || null,
      "tournament/championUid": allAdvancing[0] || winners[0] || null,
      "tournament/roundComplete": true,
      "tournament/advancingUids": allAdvancing,
    });
    return;
  }

  // Regroup advancing players into the next tournament round!
  const nextRound = (tournament.roundNumber || 1) + 1;
  const nextPods = createTournamentPods(allAdvancing);
  const advanceCount = nextPods.length > 1 ? 2 : 1;
  const now = getServerNow();

  const newTables: Record<string, TableData> = {};
  const playerUpdates: Record<string, unknown> = {};

  nextPods.forEach((podUids, podIndex) => {
    const newTableId = `r${nextRound}_p${podIndex}`;
    const { hands, centerPile, turnOrder: podTurnOrder } = dealCards(
      podUids,
      config.deckCount,
      config.includeJokers
    );

    const playerCardCounts: Record<string, number> = {};
    for (const uid of podTurnOrder) {
      playerCardCounts[uid] = hands[uid].length;
      playerUpdates[`players/${uid}/tableId`] = newTableId;
      playerUpdates[`players/${uid}/eliminated`] = false;
    }

    newTables[newTableId] = {
      state: {
        tableId: newTableId,
        podIndex,
        phase: "playing",
        turnOrder: podTurnOrder,
        activeTurnUid: podTurnOrder[0],
        lastPlayerUid: null,
        targetRank: null,
        consecutivePasses: 0,
        centerPileCount: centerPile.length,
        turnExpiresAt: getTurnExpiresAt(config.turnDurationSec, now),
        challengeExpiresAt: null,
        revealExpiresAt: null,
        winners: [],
        advanceCount,
        finishedAt: null,
        lastReveal: null,
        pendingWinUid: null,
      },
      centerPile,
      lastPlay: null,
      challengeLock: {
        challengerUid: null,
        challengerName: null,
        challengedAt: null,
      },
      playerCardCounts,
      privateHands: hands,
    };
  });

  await update(ref(db, `rooms/${roomCode}`), {
    "meta/roundNumber": nextRound,
    "tournament/roundNumber": nextRound,
    "tournament/podIds": Object.keys(newTables),
    "tournament/advancingUids": allAdvancing,
    "tournament/roundComplete": false,
    ...Object.fromEntries(
      Object.entries(newTables).map(([k, v]) => [`tables/${k}`, v])
    ),
    ...playerUpdates,
  });
}

export async function sendReaction(
  roomCode: string,
  user: User,
  emoji: string,
  tableId?: string | null
): Promise<void> {
  const reactionsRef = ref(db, `rooms/${roomCode.toUpperCase()}/reactions`);
  const newRef = push(reactionsRef);
  await set(newRef, {
    id: newRef.key,
    uid: user.uid,
    displayName: user.displayName || "Spectator",
    emoji,
    createdAt: Date.now(),
    tableId: tableId || null,
  });
}

/**
 * Resets a room back to the lobby so players can immediately start a new game
 * without losing their room code or connected players.
 */
export async function returnToLobby(
  roomCode: string,
  room: RoomData
): Promise<void> {
  const code = roomCode.toUpperCase();
  const updates: Record<string, unknown> = {
    "meta/status": "lobby",
    "meta/roundNumber": 0,
    "meta/finalWinnerUid": null,
    tournament: null,
  };

  for (const uid of Object.keys(room.players || {})) {
    updates[`players/${uid}/tableId`] = null;
    updates[`players/${uid}/eliminated`] = false;
  }

  await update(ref(db, `rooms/${code}`), updates);
}
