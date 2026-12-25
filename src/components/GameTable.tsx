"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { User } from "firebase/auth";
import { BookOpen, Eye, LogOut, Volume2, VolumeX } from "lucide-react";
import {
  Card,
  CHALLENGE_WINDOW_MS,
  DEFAULT_TABLE_THEME,
  DeclaredRank,
  PlayerProfile,
  REVEAL_DURATION_MS,
  RoomData,
  TableData,
} from "@/types/game";
import { ref, set } from "firebase/database";
import { db } from "@/lib/firebase";
import {
  callBluff,
  claimPendingPile,
  finalizeChallengeWindow,
  finalizeRevealPhase,
  passTurn,
  playCards,
  returnToLobby,
  sendReaction,
} from "@/lib/roomService";
import {
  playBluffCall,
  playCardClick,
  playCardSlide,
  playHonest,
  playLiar,
  playPass,
} from "@/lib/sounds";
import { resolveDeckCount } from "@/lib/bluffEngine";
import { claimText, playLabel, rankName } from "@/components/art/CardArt";
import { Face, REACTION_WORDS, Reaction } from "@/components/art/faces";
import { assignMasks } from "@/components/art/masks";
import { CardHand } from "@/components/CardHand";
import { Dialog } from "@/components/Dialog";
import { ReactionBar } from "@/components/ReactionBar";
import { Results, Standing } from "@/components/table/Results";
import { Reveal, VERDICT_MS } from "@/components/table/Reveal";
import {
  Caption,
  RankPicker,
  SeatInfo,
  Stage,
  TimeBar,
} from "@/components/table/Stage";

interface GameTableProps {
  room: RoomData;
  roomCode: string;
  table: TableData;
  myHand: Card[];
  currentUser: User;
  isSpectator: boolean;
}

/** What the picked cards mostly are, which is what most people will want to call them. */
function likelyRank(cards: Card[]): DeclaredRank | null {
  let best: DeclaredRank | null = null;
  let most = 0;
  for (const { rank } of cards) {
    if (rank === "JOKER") continue;
    const count = cards.filter((c) => c.rank === rank).length;
    if (count > most) [best, most] = [rank, count];
  }
  return best;
}

export function GameTable({
  room,
  roomCode,
  table,
  myHand,
  currentUser,
  isSpectator,
}: GameTableProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [declaredRank, setDeclaredRank] = useState<DeclaredRank | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showExitMenu, setShowExitMenu] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dismissedAlonePrompt, setDismissedAlonePrompt] = useState(false);

  // Restore remembered mute setting
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      setMuted(window.localStorage.getItem("bluff_sound_muted") === "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("bluff_sound_muted", next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };
  const [startCountdown, setStartCountdown] = useState(5);

  // 5-second "Get Ready!" countdown when entering a newly started table
  useEffect(() => {
    if (startCountdown <= 0) return;
    const t = setTimeout(() => setStartCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [startCountdown]);

  const state = table.state;
  const players = room.players || {};
  const myPlayer: PlayerProfile = players[currentUser.uid] || {
    uid: currentUser.uid,
    displayName: currentUser.displayName || "Player",
    photoURL: currentUser.photoURL || "",
    online: true,
    joinedAt: Date.now(),
    lastSeen: Date.now(),
  };

  const isMyTurn =
    !isSpectator &&
    state.phase === "playing" &&
    state.activeTurnUid === currentUser.uid;
  const isLeader = room.meta.leaderUid === currentUser.uid;
  const winners = state.winners || [];
  const canCallBluff =
    !isSpectator &&
    state.phase === "challenge_window" &&
    state.lastPlayerUid !== currentUser.uid &&
    !table.challengeLock?.challengerUid &&
    !winners.includes(currentUser.uid);

  // Sync clock every 250ms for smooth countdown bars
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);

  // Claim pending pile cards into own private hand when losing a bluff challenge
  const claimedRevealRef = useRef<number | null>(null);
  useEffect(() => {
    const reveal = state.lastReveal as
      | (NonNullable<typeof state.lastReveal> & { pendingPile?: Card[] })
      | null
      | undefined;
    if (
      state.phase !== "reveal" ||
      !reveal ||
      reveal.loserUid !== currentUser.uid ||
      !reveal.pendingPile ||
      reveal.pendingPile.length === 0 ||
      claimedRevealRef.current === reveal.resolvedAt
    ) {
      return;
    }
    claimedRevealRef.current = reveal.resolvedAt;
    claimPendingPile(
      roomCode,
      state.tableId,
      currentUser.uid,
      myHand,
      reveal.pendingPile
    );
  }, [
    state.phase,
    state.lastReveal,
    state.tableId,
    roomCode,
    currentUser.uid,
    myHand,
  ]);

  // Reset card selection when turn changes
  useEffect(() => {
    setSelectedIds([]);
    setDeclaredRank(null);
  }, [state.activeTurnUid, state.targetRank, state.phase]);

  // Auto-transition timers (with ref lock to prevent duplicate Firebase writes)
  const transitionLockRef = useRef<string | null>(null);
  useEffect(() => {
    if (isSpectator && !isLeader) return;
    if (
      state.turnOrder.filter(
        (uid) => !winners.includes(uid) && players[uid]?.online
      ).length === 0
    ) {
      return;
    }

    const tryRun = (key: string, fn: () => Promise<void>) => {
      if (transitionLockRef.current === key) return;
      transitionLockRef.current = key;
      fn().finally(() => {
        setTimeout(() => {
          if (transitionLockRef.current === key) {
            transitionLockRef.current = null;
          }
        }, 1500);
      });
    };

    if (
      state.phase === "challenge_window" &&
      state.challengeExpiresAt &&
      now >= state.challengeExpiresAt
    ) {
      tryRun(`challenge_${state.challengeExpiresAt}`, () =>
        finalizeChallengeWindow(roomCode, state.tableId)
      );
      return;
    }

    if (
      state.phase === "reveal" &&
      state.revealExpiresAt &&
      now >= state.revealExpiresAt
    ) {
      tryRun(`reveal_${state.revealExpiresAt}`, () =>
        finalizeRevealPhase(roomCode, state.tableId)
      );
      return;
    }

    if (state.phase === "playing" && state.activeTurnUid) {
      const hasLimit = (room.config.turnDurationSec ?? 20) > 0;
      const activeIsOffline = !players[state.activeTurnUid]?.online;
      const expired =
        hasLimit && Boolean(state.turnExpiresAt && now >= state.turnExpiresAt);
      if (activeIsOffline || expired) {
        tryRun(
          `pass_${state.activeTurnUid}_${state.turnExpiresAt ?? "offline"}`,
          () => passTurn(roomCode, state.tableId, state.activeTurnUid!)
        );
      }
    }
  }, [now, state, roomCode, isLeader, isSpectator, players]);

  const maxCardsPerPlay =
    resolveDeckCount(room.config.deckCount, state.turnOrder.length) * 4;

  // Track per-player match stats during the game for the Results screen
  const statsRef = useRef<
    Record<
      string,
      { bluffsCaught: number; wrongCalls: number; timesCaught: number }
    >
  >({});
  const lastStatRevealRef = useRef<number | null>(null);
  useEffect(() => {
    const reveal = state.lastReveal;
    if (
      state.phase !== "reveal" ||
      !reveal ||
      lastStatRevealRef.current === reveal.resolvedAt
    ) {
      return;
    }
    lastStatRevealRef.current = reveal.resolvedAt;
    const ensure = (uid: string) => {
      if (!statsRef.current[uid]) {
        statsRef.current[uid] = {
          bluffsCaught: 0,
          wrongCalls: 0,
          timesCaught: 0,
        };
      }
      return statsRef.current[uid];
    };
    if (reveal.wasLie) {
      ensure(reveal.challengerUid).bluffsCaught += 1;
      ensure(reveal.activePlayerUid).timesCaught += 1;
    } else {
      ensure(reveal.challengerUid).wrongCalls += 1;
    }
  }, [state.phase, state.lastReveal]);

  // Play distinct reveal sound when a bluff is resolved
  const soundRevealRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      state.phase !== "reveal" ||
      !state.lastReveal ||
      soundRevealRef.current === state.lastReveal.resolvedAt
    ) {
      return;
    }
    soundRevealRef.current = state.lastReveal.resolvedAt;
    // Once the cards have turned over, or the sound would give it away.
    const { wasLie } = state.lastReveal;
    setTimeout(
      () => (wasLie ? playLiar(muted) : playHonest(muted)),
      VERDICT_MS
    );
  }, [state.phase, state.lastReveal, muted]);

  const toggleCard = (cardId: string) => {
    playCardClick(muted);
    setSelectedIds((prev) =>
      prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : prev.length < maxCardsPerPlay
          ? [...prev, cardId]
          : prev
    );
  };

  const selectedCards = myHand.filter((c) => selectedIds.includes(c.id));
  const claimedRank =
    state.targetRank ?? declaredRank ?? likelyRank(selectedCards);

  const handlePlay = async () => {
    if (!isMyTurn || selectedIds.length === 0 || !claimedRank || busy) return;
    setBusy(true);
    playCardSlide(muted);
    try {
      await playCards(
        roomCode,
        state.tableId,
        myPlayer,
        myHand,
        selectedCards,
        claimedRank
      );
      setSelectedIds([]);
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(40);
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePass = async () => {
    if (!isMyTurn || !state.targetRank || busy) return;
    setBusy(true);
    playPass(muted);
    try {
      await passTurn(roomCode, state.tableId, currentUser.uid);
    } finally {
      setBusy(false);
    }
  };

  const handleCallBluff = async () => {
    if (!canCallBluff || busy) return;
    setBusy(true);
    playBluffCall(muted);
    try {
      const won = await callBluff(
        roomCode,
        state.tableId,
        myPlayer,
        room.config.includeJokers
      );
      if (won && typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate([80, 40, 80]);
      }
    } finally {
      setBusy(false);
    }
  };

  // Compute active countdown progress
  const hasTurnLimit = (room.config.turnDurationSec ?? 20) > 0;
  const configuredTurnMs = (room.config.turnDurationSec ?? 20) * 1000;
  // Null when nothing is counting down.
  let timeLeft: number | null = null;
  let secondsLeft = 0;
  if (state.phase === "playing" && hasTurnLimit && state.turnExpiresAt) {
    const remaining = Math.max(0, state.turnExpiresAt - now);
    secondsLeft = Math.ceil(remaining / 1000);
    timeLeft = Math.min(1, remaining / configuredTurnMs);
  } else if (state.phase === "challenge_window" && state.challengeExpiresAt) {
    const remaining = Math.max(0, state.challengeExpiresAt - now);
    secondsLeft = Math.ceil(remaining / 1000);
    timeLeft = Math.min(1, remaining / CHALLENGE_WINDOW_MS);
  } else if (state.phase === "reveal" && state.revealExpiresAt) {
    const remaining = Math.max(0, state.revealExpiresAt - now);
    secondsLeft = Math.ceil(remaining / 1000);
    timeLeft = Math.min(1, remaining / REVEAL_DURATION_MS);
  }

  const activePlayer = state.activeTurnUid
    ? players[state.activeTurnUid]
    : null;
  const recentReactions = Object.values(room.reactions || {})
    .filter((r) => Date.now() - r.createdAt < 4000)
    .slice(-5);

  const championUid = room.meta.finalWinnerUid;
  const champion = championUid ? players[championUid] : null;

  const onlineActiveCount = state.turnOrder.filter(
    (uid) => !winners.includes(uid) && players[uid]?.online
  ).length;
  const showAlonePrompt =
    !isSpectator &&
    state.phase !== "finished" &&
    onlineActiveCount <= 1 &&
    !dismissedAlonePrompt;

  const masks = assignMasks(players);
  const nameOf = (uid: string | null | undefined, fallback = "Someone") =>
    uid === currentUser.uid
      ? "You"
      : (uid && players[uid]?.displayName) || fallback;
  const maskOf = (uid: string) => masks[uid] ?? "fox";

  const watching = isSpectator || winners.includes(currentUser.uid);
  const seats: SeatInfo[] = state.turnOrder
    .filter((uid) => uid !== currentUser.uid && players[uid]?.online)
    .map((uid) => ({
      id: uid,
      name: players[uid].displayName.split(" ")[0],
      mask: maskOf(uid),
      photoURL: players[uid].photoURL,
      cards: table.playerCardCounts?.[uid] ?? 0,
      active: state.phase === "playing" && state.activeTurnUid === uid,
      out: winners.includes(uid),
      host: uid === room.meta.leaderUid,
    }));

  // The last claim stays on the table until the pile is picked up or cleared.
  const claim =
    state.targetRank && state.centerPileCount > 0 ? table.lastPlay : null;
  const claimIsMine = claim?.playerUid === currentUser.uid;
  const words = describe();

  function describe(): { title: string; by?: string; text: string } {
    const active = activePlayer?.displayName.split(" ")[0] ?? "Someone";
    const said = claim && {
      title: claimText(claim.declaredRank, claim.cardCount),
      by: claimIsMine ? "You said" : `${claim.playerName} says`,
    };
    if (state.phase === "challenge_window" && said) {
      const caller = table.challengeLock?.challengerName;
      const last = Boolean(state.pendingWinUid);
      let text = "Anyone at the table can call it.";
      if (caller) text = `${caller} called it.`;
      else if (claimIsMine) {
        text = last ? "Your last cards. Hold your nerve." : "Hold your nerve.";
      } else if (last)
        text = "Those were their last cards. Call it now or they win.";
      else if (canCallBluff) text = "Do you believe it?";
      return { ...said, text };
    }
    if (state.phase !== "playing") return { title: "", text: "" };
    if (!state.targetRank) {
      return isMyTurn
        ? {
            title: "You start",
            text: `Play up to ${maxCardsPerPlay} cards as any rank.${
              state.centerPileCount > 0
                ? ` There ${state.centerPileCount === 1 ? "is" : "are"} ${state.centerPileCount} in the pile already.`
                : ""
            }`,
          }
        : { title: `${active} starts`, text: "They can name any rank." };
    }
    const ranks = rankName(state.targetRank, 2);
    const text = isMyTurn
      ? `Your turn. Add ${ranks}, or pass.`
      : `${active} can add ${ranks} or pass.`;
    return said
      ? { ...said, text }
      : { title: isMyTurn ? "Your turn" : `${active} is up`, text };
  }

  // Watching: people who came to, and people at the room who are not in this game.
  const spectatorNames = [
    ...Object.values(room.spectators || {}).filter(
      (s) => s && s.online !== false
    ),
    ...Object.entries(players)
      .filter(
        ([uid, p]) =>
          p?.online &&
          (!state.turnOrder.includes(uid) || winners.includes(uid)) &&
          // Playing at another table is not watching this one.
          (!p.tableId || p.tableId === state.tableId || p.eliminated) &&
          !(room.spectators?.[uid] && room.spectators[uid].online !== false)
      )
      .map(([, p]) => p),
  ].map((p) => (p.displayName || "Spectator").split(" ")[0]);

  const barWords =
    room.config.mode === "tournament" && room.tournament
      ? [
          `Round ${room.tournament.roundNumber}, table ${state.podIndex + 1} of ${
            room.tournament.podIds?.length || 1
          }`,
          state.advanceCount === 1
            ? "One winner"
            : `First ${state.advanceCount} go through`,
        ]
      : [];

  const backToLobby = async () => {
    setBusy(true);
    try {
      setShowExitMenu(false);
      setShowRules(false);
      await returnToLobby(roomCode, room);
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setShowExitMenu(false);
    try {
      const list = isSpectator && !isLeader ? "spectators" : "players";
      await set(
        ref(
          db,
          `rooms/${roomCode.toUpperCase()}/${list}/${currentUser.uid}/online`
        ),
        false
      );
    } finally {
      router.push("/");
    }
  };

  const reveal = state.phase === "reveal" ? state.lastReveal : null;

  return (
    <div
      className="game"
      data-felt={room.config.tableTheme ?? DEFAULT_TABLE_THEME}
    >
      <header className="game-bar">
        <div className="game-bar-side">
          <button
            type="button"
            onClick={() => (isLeader ? setShowExitMenu(true) : leave())}
            className="icon-button"
            title="Leave the table"
            aria-label="Leave the table"
          >
            <LogOut className="size-5 -scale-x-100" strokeWidth={1.7} />
          </button>
        </div>
        <div className="game-bar-words">
          {barWords.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {spectatorNames.length > 0 && (
            <p
              className="flex items-center justify-center gap-1.5 text-smoke"
              title={spectatorNames.join(", ")}
            >
              <Eye className="size-3.5 shrink-0" strokeWidth={1.7} />
              <span className="truncate">
                {spectatorNames.slice(0, 3).join(", ")}
                {spectatorNames.length > 3 &&
                  ` and ${spectatorNames.length - 3} more`}{" "}
                watching
              </span>
            </p>
          )}
        </div>
        <div className="game-bar-side">
          <button
            type="button"
            onClick={toggleMute}
            className="icon-button"
            title={muted ? "Turn sound on" : "Turn sound off"}
            aria-label={muted ? "Turn sound on" : "Turn sound off"}
          >
            {muted ? (
              <VolumeX className="size-5" strokeWidth={1.7} />
            ) : (
              <Volume2 className="size-5" strokeWidth={1.7} />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="icon-button"
            title="Rules"
            aria-label="Rules"
          >
            <BookOpen className="size-5" strokeWidth={1.7} />
          </button>
        </div>
      </header>

      <Stage
        seats={seats}
        timeLeft={timeLeft}
        targetRank={
          claim || state.phase === "playing" ? state.targetRank : null
        }
        pileCount={state.centerPileCount}
        latest={claim?.cardCount ?? 0}
        latestIsMine={claimIsMine}
        dimmed={isMyTurn && !state.targetRank}
      >
        {isMyTurn && !state.targetRank && (
          <RankPicker
            hand={myHand}
            named={selectedCards.length > 0 ? claimedRank : declaredRank}
            onName={(rank) => {
              playCardClick(muted);
              setDeclaredRank(rank);
            }}
          />
        )}
        {recentReactions.length > 0 && (
          <div className="bubbles">
            {recentReactions.map((r) => {
              const known = r.emoji in REACTION_WORDS;
              return (
                <span key={r.id} className="bubble">
                  {known && (
                    <Face reaction={r.emoji as Reaction} className="size-6" />
                  )}
                  {known ? REACTION_WORDS[r.emoji as Reaction] : r.emoji}
                  <small>{r.displayName.split(" ")[0]}</small>
                </span>
              );
            })}
          </div>
        )}
        <Caption {...words} />
        {(isMyTurn || state.phase === "challenge_window") &&
          timeLeft !== null && (
            <TimeBar left={timeLeft} low={secondsLeft <= 3} />
          )}
      </Stage>

      {watching ? (
        <div className="reaction-bar">
          <p className="mb-2 text-center text-sm text-bone">
            {isSpectator
              ? "You are watching this one."
              : "You are out of cards. Watch the rest."}
          </p>
          <ReactionBar
            onSend={(reaction) =>
              sendReaction(roomCode, currentUser, reaction, state.tableId)
            }
          />
        </div>
      ) : (
        <>
          <CardHand
            cards={myHand}
            selectedIds={selectedIds}
            onToggleCard={toggleCard}
            disabled={!isMyTurn}
            maxSelectable={maxCardsPerPlay}
          />
          <div className="controls">
            {canCallBluff && (
              <button
                type="button"
                onClick={handleCallBluff}
                disabled={busy}
                data-urgent={secondsLeft <= 3 || Boolean(state.pendingWinUid)}
                className="plate plate-ivory"
              >
                Call bluff
              </button>
            )}
            {isMyTurn && (
              <button
                type="button"
                disabled={busy || !state.targetRank}
                onClick={handlePass}
                title={
                  state.targetRank
                    ? "Pass your turn"
                    : "Pick cards to start the pile"
                }
                className="plate plate-quiet plate-small"
              >
                Pass
              </button>
            )}
            {isMyTurn && (
              <button
                type="button"
                disabled={selectedIds.length === 0 || !claimedRank || busy}
                onClick={handlePlay}
                className="plate plate-crimson"
              >
                {selectedIds.length === 0
                  ? state.targetRank
                    ? `Play ${rankName(state.targetRank, 2)}`
                    : "Pick cards"
                  : claimedRank
                    ? playLabel(claimedRank, selectedIds.length)
                    : "Name a rank"}
              </button>
            )}
          </div>
        </>
      )}

      {reveal && (
        <Reveal
          key={reveal.resolvedAt}
          accused={{
            name: nameOf(reveal.activePlayerUid, reveal.activePlayerName),
            mask: maskOf(reveal.activePlayerUid),
          }}
          challenger={{
            name: nameOf(reveal.challengerUid, reveal.challengerName),
            mask: maskOf(reveal.challengerUid),
          }}
          declaredRank={reveal.declaredRank}
          cards={reveal.playedCards}
          wasLie={reveal.wasLie}
          remark={remark(reveal, currentUser.uid)}
          outcome={
            <>
              {reveal.loserUid === currentUser.uid
                ? "You pick"
                : `${reveal.loserName} picks`}{" "}
              up <span className="numerals">{reveal.pileSizePickedUp}</span>{" "}
              {reveal.pileSizePickedUp === 1 ? "card" : "cards"}.
            </>
          }
        />
      )}

      {startCountdown > 0 && state.phase === "playing" && (
        <div className="countdown" role="status">
          <p className="font-display text-3xl">The cards are dealt</p>
          <p
            key={startCountdown}
            className="countdown-number font-sans font-extrabold tabular-nums"
          >
            {startCountdown}
          </p>
          <p className="text-bone">
            {isMyTurn
              ? "You start."
              : `${activePlayer?.displayName ?? "Someone"} starts.`}
          </p>
        </div>
      )}

      {state.phase === "finished" && (
        <Results
          mask={
            championUid || winners[0]
              ? maskOf(championUid || winners[0])
              : undefined
          }
          title={
            championUid === currentUser.uid
              ? "You win"
              : champion
                ? `${champion.displayName} wins`
                : winners.includes(currentUser.uid)
                  ? "You go through"
                  : "Table finished"
          }
          text={
            champion
              ? room.config.mode === "tournament"
                ? "Won the whole tournament."
                : "Got rid of every last card."
              : "The next round starts when every table is done."
          }
          standings={standings()}
        >
          <button
            type="button"
            onClick={() => router.push("/")}
            className="plate plate-quiet flex-1"
          >
            Leave
          </button>
          {(isLeader || !players[room.meta.leaderUid]?.online) && (
            <button
              type="button"
              disabled={busy}
              onClick={backToLobby}
              className="plate plate-crimson flex-[1.4]"
            >
              Back to the lobby
            </button>
          )}
        </Results>
      )}

      <Dialog
        title="Leave the game?"
        open={showExitMenu && isLeader}
        onClose={() => setShowExitMenu(false)}
      >
        <p className="text-bone">
          You are the host. You can take everyone back to the lobby for a new
          game, or leave by yourself.
        </p>
        <div className="mt-6 grid gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={backToLobby}
            className="plate plate-crimson"
          >
            Take everyone to the lobby
          </button>
          <button type="button" onClick={leave} className="plate plate-quiet">
            Leave by myself
          </button>
        </div>
      </Dialog>

      <Dialog
        title="Still playing?"
        open={showAlonePrompt}
        onClose={() => setDismissedAlonePrompt(true)}
      >
        <p className="text-bone">
          Everyone else at this table has gone offline.
        </p>
        <div className="mt-6 grid gap-3">
          {isLeader && (
            <button
              type="button"
              disabled={busy}
              onClick={backToLobby}
              className="plate plate-crimson"
            >
              Back to the lobby
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissedAlonePrompt(true)}
            className="plate plate-quiet"
          >
            Keep waiting
          </button>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="text-link justify-center"
          >
            Leave the table
          </button>
        </div>
      </Dialog>

      <Dialog
        title="Rules"
        open={showRules}
        onClose={() => setShowRules(false)}
      >
        <dl className="grid gap-5 text-bone">
          <Rule title="The idea">
            Get rid of all your cards first. You play them face down and say
            what they are. You do not have to tell the truth.
          </Rule>
          <Rule title="Your turn">
            Whoever starts plays 1 to {maxCardsPerPlay} cards and calls them any
            rank. Everyone after that adds cards of that same rank, whether or
            not they really hold any, or passes.
            {hasTurnLimit && " If your time runs out, you pass."}
          </Rule>
          <Rule title="Calling bluff">
            After every play there are {CHALLENGE_WINDOW_MS / 1000} seconds to
            call it. The first call counts. If it was a bluff, the liar picks up
            the whole pile. If it was true, whoever called does.
            {room.config.includeJokers && " Jokers count as any rank."}
          </Rule>
          <Rule title="If nobody calls">
            When everyone else has passed, the pile leaves the game face down,
            and whoever played last starts again.
          </Rule>
          <Rule title="Going out">
            Play your last cards and you win, unless someone calls them and is
            right.
          </Rule>
        </dl>
        {isLeader && (
          <button
            type="button"
            disabled={busy}
            onClick={backToLobby}
            className="plate plate-quiet mt-7 w-full"
          >
            Take everyone to the lobby
          </button>
        )}
      </Dialog>
    </div>
  );

  /** Whoever went out, in order, then the rest by how few cards they kept. */
  function standings(): Standing[] {
    const count = (uid: string) => table.playerCardCounts?.[uid] ?? 0;
    const rest = state.turnOrder
      .filter((uid) => !winners.includes(uid))
      .sort((a, b) => count(a) - count(b));
    return [...winners, ...rest].map((uid) => {
      const s = statsRef.current[uid];
      const parts: string[] = [];
      if (s?.bluffsCaught) {
        parts.push(
          `${s.bluffsCaught} bluff${s.bluffsCaught === 1 ? "" : "s"} caught`
        );
      }
      if (s?.timesCaught) {
        parts.push(`caught ${s.timesCaught}×`);
      }
      if (s?.wrongCalls) {
        parts.push(
          `${s.wrongCalls} wrong call${s.wrongCalls === 1 ? "" : "s"}`
        );
      }
      return {
        id: uid,
        name: nameOf(uid, "Left the table"),
        mask: maskOf(uid),
        detail: parts.length > 0 ? parts.join(" · ") : "Clean game",
        best: winners.includes(uid),
        result: winners.includes(uid)
          ? state.advanceCount > 1
            ? "Goes through"
            : "Out"
          : `${count(uid)} ${count(uid) === 1 ? "card" : "cards"}`,
      };
    });
  }
}

function remark(
  reveal: NonNullable<TableData["state"]["lastReveal"]>,
  you: string
): string {
  const { wasLie, challengerUid, activePlayerUid } = reveal;
  if (challengerUid === you) {
    return wasLie ? "You saw right through it." : "They had them all along.";
  }
  if (activePlayerUid === you) {
    return wasLie
      ? "They saw right through you."
      : "You were telling the truth.";
  }
  return wasLie
    ? `${reveal.challengerName} saw right through it.`
    : `${reveal.activePlayerName} was telling the truth.`;
}

function Rule({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="font-display text-xl font-medium text-ivory">{title}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
