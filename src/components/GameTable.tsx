"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { User } from "firebase/auth";
import {
  AlertTriangle,
  BookOpen,
  Crown,
  Layers,
  LogOut,
  RotateCcw,
  SkipForward,
  Trophy,
  Send,
  Eye,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  AUTO_PASS_GRACE_MS,
  Card,
  CHALLENGE_WINDOW_MS,
  DeclaredRank,
  PlayerProfile,
  REVEAL_DURATION_MS,
  RoomData,
  STANDARD_RANKS,
  TableData,
  TURN_DURATION_MS,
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
import { PlayingCard } from "@/components/PlayingCard";
import { CardHand } from "@/components/CardHand";
import { ReactionBar } from "@/components/ReactionBar";

interface GameTableProps {
  room: RoomData;
  roomCode: string;
  table: TableData;
  myHand: Card[];
  currentUser: User;
  isSpectator: boolean;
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
  const [declaredRank, setDeclaredRank] = useState<DeclaredRank>("A");
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showExitMenu, setShowExitMenu] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dismissedAlonePrompt, setDismissedAlonePrompt] = useState(false);

  const playTone = (freq: number, duration = 0.08) => {
    if (muted || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.value = 0.05;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore audio autoplay blocks
    }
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
  }, [state.phase, state.lastReveal, state.tableId, roomCode, currentUser.uid, myHand]);

  // Reset card selection when turn changes
  useEffect(() => {
    setSelectedIds([]);
    if (state.targetRank) {
      setDeclaredRank(state.targetRank);
    }
  }, [state.activeTurnUid, state.targetRank, state.phase]);

  // Auto-transition timers (with ref lock to prevent duplicate Firebase writes)
  const transitionLockRef = useRef<string | null>(null);
  useEffect(() => {
    if (isSpectator && !isLeader) return;
    if (
      state.turnOrder.filter((uid) => !winners.includes(uid) && players[uid]?.online)
        .length === 0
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
    if (state.lastReveal.wasLie) {
      playLiar(muted);
    } else {
      playHonest(muted);
    }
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

  const handlePlay = async () => {
    if (!isMyTurn || selectedIds.length === 0 || busy) return;
    setBusy(true);
    playCardSlide(muted);
    try {
      const selectedCards = myHand.filter((c) => selectedIds.includes(c.id));
      await playCards(
        roomCode,
        state.tableId,
        myPlayer,
        myHand,
        selectedCards,
        state.targetRank ?? declaredRank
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
  let progressPct = 0;
  let secondsLeft = 0;
  if (state.phase === "playing" && hasTurnLimit && state.turnExpiresAt) {
    const remaining = Math.max(0, state.turnExpiresAt - now);
    secondsLeft = Math.ceil(remaining / 1000);
    progressPct = Math.min(100, (remaining / configuredTurnMs) * 100);
  } else if (state.phase === "challenge_window" && state.challengeExpiresAt) {
    const remaining = Math.max(0, state.challengeExpiresAt - now);
    secondsLeft = Math.ceil(remaining / 1000);
    progressPct = Math.min(100, (remaining / CHALLENGE_WINDOW_MS) * 100);
  } else if (state.phase === "reveal" && state.revealExpiresAt) {
    const remaining = Math.max(0, state.revealExpiresAt - now);
    secondsLeft = Math.ceil(remaining / 1000);
    progressPct = Math.min(100, (remaining / REVEAL_DURATION_MS) * 100);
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

  const themeId = room.config.tableTheme ?? "emerald";
  const accent = {
    emerald: {
      banner: "bg-emerald-500 text-slate-950 shadow-emerald-500/35",
      badge: "bg-emerald-400 text-slate-950",
      ring: "ring-emerald-400 border-emerald-400 shadow-emerald-400/40",
      play: "bg-emerald-500 hover:bg-emerald-400 text-slate-950",
      table:
        "bg-[radial-gradient(ellipse_at_center,_#10b98138_0%,_#064e3b_55%,_#022c22_100%)] border-stone-900 ring-amber-300/40",
    },
    navy: {
      banner: "bg-sky-500 text-slate-950 shadow-sky-500/35",
      badge: "bg-sky-400 text-slate-950",
      ring: "ring-sky-400 border-sky-400 shadow-sky-400/40",
      play: "bg-sky-500 hover:bg-sky-400 text-slate-950",
      table:
        "bg-[radial-gradient(ellipse_at_center,_#38bdf833_0%,_#1e3a8a_55%,_#0c1a3a_100%)] border-stone-900 ring-sky-300/40",
    },
    crimson: {
      banner: "bg-rose-500 text-white shadow-rose-500/35",
      badge: "bg-rose-400 text-slate-950",
      ring: "ring-rose-400 border-rose-400 shadow-rose-400/40",
      play: "bg-rose-500 hover:bg-rose-400 text-white",
      table:
        "bg-[radial-gradient(ellipse_at_center,_#f43f5e38_0%,_#881337_55%,_#3b0a17_100%)] border-stone-900 ring-rose-300/40",
    },
    midnight: {
      banner: "bg-amber-400 text-slate-950 shadow-amber-400/35",
      badge: "bg-amber-400 text-slate-950",
      ring: "ring-amber-400 border-amber-400 shadow-amber-400/40",
      play: "bg-amber-400 hover:bg-amber-300 text-slate-950",
      table:
        "bg-[radial-gradient(ellipse_at_center,_#fbbf242e_0%,_#292524_58%,_#0c0a09_100%)] border-stone-900 ring-amber-400/45",
    },
  }[themeId];

  return (
    <div
      className={`min-h-[100dvh] theme-${themeId} text-slate-50 flex flex-col justify-between ${
        state.phase === "challenge_window" && secondsLeft <= 3
          ? "animate-danger-vignette"
          : ""
      }`}
    >
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-black/45 backdrop-blur-md border-b border-amber-300/25">
        <div className="max-w-md mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400">
              Target Rank
            </p>
            <p className="text-xl font-black text-amber-400 leading-none">
              {state.targetRank ?? "ANY"}
            </p>
          </div>

          <div className="text-center">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">
              {state.phase === "challenge_window"
                ? "Challenge!"
                : state.phase === "reveal"
                ? "Reveal"
                : state.phase === "finished"
                ? "Finished"
                : activePlayer?.uid === currentUser.uid
                ? "Your Turn"
                : activePlayer?.displayName || "—"}
            </p>
            <p className="text-sm font-bold text-slate-100">
              {state.phase === "finished"
                ? "Game Over"
                : `${secondsLeft}s`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-end gap-1">
                <Layers className="w-3 h-3" /> Pile
              </p>
              <p className="text-xl font-black text-emerald-400 leading-none">
                {state.centerPileCount}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title={muted ? "Unmute sound" : "Mute sound"}
              aria-label={muted ? "Unmute sound" : "Mute sound"}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title="Game rules"
              aria-label="Game rules"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={async () => {
                if (isLeader) {
                  setShowExitMenu(true);
                  return;
                }
                try {
                  const basePath = isSpectator
                    ? `rooms/${roomCode.toUpperCase()}/spectators/${currentUser.uid}/online`
                    : `rooms/${roomCode.toUpperCase()}/players/${currentUser.uid}/online`;
                  await set(ref(db, basePath), false);
                } finally {
                  router.push("/");
                }
              }}
              className="p-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 hover:text-rose-300 text-slate-400 transition"
              title={isLeader ? "Exit or Return to Lobby" : "Exit to home"}
              aria-label={isLeader ? "Exit or Return to Lobby" : "Exit to home"}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        {/* Countdown Progress Bar */}
        <div className="h-1 w-full bg-slate-800">
          <div
            className={`h-full transition-all duration-200 ${
              state.phase === "challenge_window"
                ? "bg-rose-500"
                : state.phase === "reveal"
                ? "bg-amber-400"
                : isMyTurn
                ? "bg-emerald-400"
                : "bg-sky-500"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Main Felt Table Area */}
      <main className="flex-1 min-h-[220px] max-w-md w-full mx-auto px-3 py-2 flex flex-col items-center justify-between gap-2">
        {/* Tournament Round & Table Badge */}
        {room.config.mode === "tournament" && room.tournament && (
          <div className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs">
            <span className="font-bold text-amber-400">
              Round {room.tournament.roundNumber} · Table {state.podIndex + 1} of{" "}
              {room.tournament.podIds?.length || 1}
            </span>
            <span className="text-slate-300">
              Top {state.advanceCount} advance
            </span>
          </div>
        )}

        {/* Prominent Turn Banner */}
        {state.phase === "playing" && (
          <div
            className={`w-full py-1.5 px-3 rounded-xl text-center font-black tracking-wide transition-all shrink-0 ${
              isMyTurn
                ? `${accent.banner} text-sm shadow-lg animate-pulse`
                : "bg-black/40 border border-white/15 text-slate-200 text-xs"
            }`}
          >
            {isMyTurn
              ? state.targetRank
                ? `YOUR TURN — Play ${state.targetRank} or Pass`
                : `YOUR TURN — Play 1–${maxCardsPerPlay} & Declare`
              : `${activePlayer?.displayName || "Player"}'s Turn`}
          </div>
        )}

        {/* Online Spectators Pill */}
        {(() => {
          const fromSpectators = Object.entries(room.spectators || {})
            .filter(([, s]) => s && s.online !== false)
            .map(([uid, s]) => ({
              uid: s.uid || uid,
              displayName: s.displayName || "Spectator",
            }));
          const fromPlayersNotPlaying = Object.entries(room.players || {})
            .filter(
              ([uid, p]) =>
                p &&
                p.online &&
                (!state.turnOrder.includes(uid) || winners.includes(uid)) &&
                !fromSpectators.some((s) => s.uid === uid)
            )
            .map(([uid, p]) => ({
              uid: p.uid || uid,
              displayName: p.displayName || "Spectator",
            }));
          const onlineSpectators = [
            ...fromSpectators,
            ...fromPlayersNotPlaying,
          ];
          return (
            <div className="w-full flex items-center justify-center gap-1.5 flex-wrap px-2 py-1 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[11px] text-slate-400">
              <Eye className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
              <span className="font-semibold text-amber-300/90">
                Spectators ({onlineSpectators.length})
              </span>
              {onlineSpectators.length === 0 ? (
                <span className="text-slate-500">— None</span>
              ) : (
                onlineSpectators.map((s) => (
                  <span
                    key={s.uid}
                    className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-200"
                  >
                    {s.displayName.split(" ")[0]}
                  </span>
                ))
              )}
            </div>
          );
        })()}

        {/* Floating Emoji Reactions */}
        {recentReactions.length > 0 && (
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {recentReactions.map((r) => (
              <span
                key={r.id}
                className="px-2.5 py-1 rounded-full bg-slate-800/90 border border-slate-700 text-xs flex items-center gap-1 animate-bounce"
              >
                <span>{r.emoji}</span>
                <span className="text-slate-300">
                  {r.displayName.split(" ")[0]}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Center Oval Poker Table with Seated Opponents Around It */}
        <div className="relative w-full flex-1 min-h-[240px] flex items-center justify-center py-6 px-4">
          {/* Opponents positioned around the Left, Top, and Right edges */}
          {(() => {
            const opponents = state.turnOrder.filter(
              (uid) => uid !== currentUser.uid && players[uid]?.online
            );
            return opponents.map((uid, idx) => {
              const p = players[uid];
              if (!p) return null;
              const count = table.playerCardCounts?.[uid] ?? 0;
              const isActive = state.activeTurnUid === uid;
              const won = winners.includes(uid);
              const t =
                opponents.length === 1
                  ? 0.5
                  : idx / (opponents.length - 1);
              // Arc from left (195°) -> top (270°) -> right (345°)
              const angleRad = ((195 + t * 150) * Math.PI) / 180;
              const leftPct = 50 + Math.cos(angleRad) * 44;
              const topPct = 52 + Math.sin(angleRad) * 44;

              return (
                <div
                  key={uid}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-0.5 transition-all"
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                >
                  <div className="relative">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-xs border-2 bg-slate-950/90 shadow-lg transition-all ${
                        won
                          ? "border-amber-400 ring-2 ring-amber-400/50"
                          : isActive
                          ? `${accent.ring} ring-2 scale-110`
                          : "border-white/25"
                      }`}
                    >
                      {(p.displayName || "P").charAt(0).toUpperCase()}
                    </div>
                    {uid === room.meta.leaderUid && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-slate-950 border border-amber-400/80 flex items-center justify-center">
                        <Crown className="w-2.5 h-2.5 text-amber-400" />
                      </span>
                    )}
                    {isActive && !won && (
                      <span
                        className={`absolute -bottom-1.5 left-1/2 -translate-x-1/2 text-[7px] px-1 py-0.5 rounded-full font-black whitespace-nowrap ${accent.badge}`}
                      >
                        TURN
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold truncate max-w-[58px] text-slate-100 drop-shadow mt-0.5">
                    {p.displayName.split(" ")[0]}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-black/70 border border-white/15 font-bold text-amber-200 leading-none">
                    {won ? "OUT!" : `${count}`}
                  </span>
                </div>
              );
            });
          })()}

          <div
            className={`relative w-full h-full min-h-[180px] rounded-[999px] border-[6px] ring-2 shadow-[0_18px_45px_rgba(0,0,0,0.65)] p-5 flex flex-col items-center justify-center gap-2.5 ${accent.table}`}
          >
          {/* Finished State */}
          {state.phase === "finished" && (
            <div className="text-center space-y-4">
              <Crown className="w-12 h-12 text-amber-400 mx-auto" />
              <h2 className="text-2xl font-black text-amber-400">
                {champion
                  ? `${champion.displayName} Wins!`
                  : "Table Finished!"}
              </h2>
              <p className="text-xs text-slate-300">
                {room.config.mode === "tournament"
                  ? "Advancing players move to the next round."
                  : "Thanks for playing Bluff!"}
              </p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                {isLeader && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await returnToLobby(roomCode, room);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Back to Lobby / New Game
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => router.push("/")}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm flex items-center justify-center gap-1.5 transition"
                >
                  <LogOut className="w-4 h-4" />
                  Exit Room
                </button>
              </div>
            </div>
          )}

          {/* Reveal Phase — Dramatic Face-Off */}
          {state.phase === "reveal" && state.lastReveal && (
            <div className="text-center space-y-3 w-full">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200/80">
                {state.lastReveal.challengerName.split(" ")[0]} vs{" "}
                {state.lastReveal.activePlayerName.split(" ")[0]}
              </p>
              <div
                className={`inline-flex items-center gap-1.5 px-5 py-1.5 rounded-full text-sm font-black uppercase tracking-widest animate-stamp-slam shadow-xl ${
                  state.lastReveal.wasLie
                    ? "bg-rose-600 text-white ring-2 ring-rose-300/70"
                    : "bg-amber-400 text-slate-950 ring-2 ring-amber-200/80"
                }`}
              >
                {state.lastReveal.wasLie ? "LIAR!" : "HONEST!"}
              </div>
              <p className="text-xs text-slate-200">
                Claimed {state.lastReveal.playedCards.length}×{" "}
                <strong className="text-amber-300">
                  {state.lastReveal.declaredRank}
                </strong>
              </p>
              <div className="flex justify-center gap-2 flex-wrap">
                {state.lastReveal.playedCards.map((card, idx) => (
                  <div
                    key={card.id}
                    className="animate-flip-in"
                    style={{ animationDelay: `${idx * 90}ms` }}
                  >
                    <PlayingCard card={card} size="md" />
                  </div>
                ))}
              </div>
              <p className="text-xs font-semibold text-amber-200">
                {state.lastReveal.loserName} picks up{" "}
                {state.lastReveal.pileSizePickedUp} cards!
              </p>
            </div>
          )}

          {/* Challenge Window */}
          {state.phase === "challenge_window" && table.lastPlay && (
            <div className="text-center space-y-4 w-full">
              <p className="text-sm text-slate-200">
                <strong>{table.lastPlay.playerName}</strong> played{" "}
                <strong className="text-amber-400">
                  {table.lastPlay.cardCount}× {table.lastPlay.declaredRank}
                </strong>
              </p>
              <div className="flex justify-center items-center gap-1.5 flex-wrap">
                {Array.from({
                  length: Math.min(5, table.lastPlay.cardCount),
                }).map((_, i) => (
                  <PlayingCard key={i} faceDown size="sm" />
                ))}
                {table.lastPlay.cardCount > 5 && (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-xs font-black text-emerald-300">
                    +{table.lastPlay.cardCount - 5} more
                  </span>
                )}
              </div>

              {canCallBluff ? (
                <button
                  type="button"
                  onClick={handleCallBluff}
                  disabled={busy}
                  className="w-full py-4 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-95 transition text-white font-black text-xl tracking-wide shadow-lg shadow-rose-600/40 flex items-center justify-center gap-2 animate-pulse"
                >
                  <AlertTriangle className="w-6 h-6" />
                  CALL BLUFF!
                </button>
              ) : (
                <p className="text-xs text-slate-400">
                  Waiting for challenges ({secondsLeft}s)...
                </p>
              )}
            </div>
          )}

          {/* Playing Phase Center Pile */}
          {state.phase === "playing" && (
            <div className="text-center space-y-3">
              {state.centerPileCount > 0 ? (
                <div className="relative flex items-center justify-center h-24">
                  <PlayingCard faceDown size="md" className="-rotate-6" />
                  <PlayingCard
                    faceDown
                    size="md"
                    className="absolute rotate-6 translate-x-2"
                  />
                  <span className="absolute -bottom-2 px-2.5 py-0.5 rounded-full bg-slate-900 border border-emerald-500/50 text-xs font-bold text-emerald-300">
                    {state.centerPileCount} in pile
                  </span>
                </div>
              ) : (
                <div className="w-16 h-24 rounded-xl border-2 border-dashed border-emerald-500/40 flex items-center justify-center text-[10px] text-emerald-300/60 mx-auto">
                  Empty
                </div>
              )}
              <p className="text-xs text-slate-300">
                {isMyTurn
                  ? state.targetRank
                    ? `Select 1–4 cards claiming ${state.targetRank}, or Pass.`
                    : "Select 1–4 cards and declare a Rank!"
                  : `Waiting for ${activePlayer?.displayName || "player"}...`}
              </p>
            </div>
          )}
        </div>

        </div>

        {/* Spectator Badge + Reaction Bar */}
        {(isSpectator || state.winners?.includes(currentUser.uid)) && (
          <div className="w-full space-y-2">
            <div className="flex items-center justify-center gap-1.5 text-xs text-amber-300">
              <Eye className="w-3.5 h-3.5" />
              <span>
                {isSpectator ? "Spectator Mode" : "You Finished — Watching Live"}
              </span>
            </div>
            <ReactionBar
              onSend={(emoji) =>
                sendReaction(roomCode, currentUser, emoji, state.tableId)
              }
            />
          </div>
        )}
      </main>

      {/* Bottom Hand & Controls */}
      {!isSpectator && !state.winners?.includes(currentUser.uid) && (
        <footer className="shrink-0 bg-black/45 backdrop-blur-md border-t border-amber-300/25 pb-14 sm:pb-3 pt-1.5">
          <div className="max-w-md mx-auto">
            {isMyTurn && !state.targetRank && (
              <div className="px-4 pb-2">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5 text-center">
                  Declare Rank
                </p>
                <div className="grid grid-cols-7 gap-1.5">
                  {STANDARD_RANKS.map((rank) => (
                    <button
                      key={rank}
                      type="button"
                      onClick={() => setDeclaredRank(rank)}
                      className={`h-9 rounded-lg text-xs font-bold border transition ${
                        declaredRank === rank
                          ? "bg-amber-400 text-slate-950 border-amber-400"
                          : "bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      {rank}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <CardHand
              cards={myHand}
              selectedIds={selectedIds}
              onToggleCard={toggleCard}
              disabled={!isMyTurn}
              maxSelectable={maxCardsPerPlay}
            />

            <div className="px-4 pt-2 flex gap-2">
              {state.targetRank && (
                <button
                  type="button"
                  disabled={!isMyTurn || busy}
                  onClick={handlePass}
                  className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold text-sm flex items-center justify-center gap-1.5 transition active:scale-95"
                >
                  <SkipForward className="w-4 h-4" />
                  Pass
                </button>
              )}
              <button
                type="button"
                disabled={!isMyTurn || selectedIds.length === 0 || busy}
                onClick={handlePlay}
                className={`flex-1 py-3 rounded-xl btn-3d ${accent.play} disabled:bg-slate-800 disabled:text-slate-500 font-black text-sm flex items-center justify-center gap-2`}
              >
                <Send className="w-4 h-4" />
                {selectedIds.length > 0
                  ? `Play ${selectedIds.length}× ${state.targetRank ?? declaredRank}`
                  : isMyTurn
                  ? `Select 1–${maxCardsPerPlay} Cards`
                  : "Waiting..."}
              </button>
            </div>
          </div>
        </footer>
      )}
      {/* 5-Second Game Start Countdown Overlay */}
      {startCountdown > 0 && state.phase === "playing" && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center space-y-4">
          <p className="text-sm uppercase tracking-[0.25em] text-amber-400 font-bold">
            Get Ready!
          </p>
          <div className="text-8xl font-black text-emerald-400 animate-ping">
            {startCountdown}
          </div>
          <p className="text-sm text-slate-300">
            Cards are dealt. Game starts in {startCountdown}s...
          </p>
        </div>
      )}

      {/* Leader Exit / Return to Lobby Modal */}
      {showExitMenu && isLeader && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-3xl bg-slate-900 border border-slate-700 p-5 text-center space-y-3">
            <h3 className="text-lg font-black text-amber-400">Leave Game?</h3>
            <p className="text-xs text-slate-400">
              Return everyone to the lobby for a new game, or exit the room.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setShowExitMenu(false);
                  await returnToLobby(roomCode, room);
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 transition"
            >
              <RotateCcw className="w-4 h-4" />
              Return to Lobby
            </button>
            <button
              type="button"
              onClick={async () => {
                setShowExitMenu(false);
                try {
                  await set(
                    ref(
                      db,
                      `rooms/${roomCode.toUpperCase()}/players/${currentUser.uid}/online`
                    ),
                    false
                  );
                } finally {
                  router.push("/");
                }
              }}
              className="w-full py-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-bold text-sm flex items-center justify-center gap-1.5 transition"
            >
              <LogOut className="w-4 h-4" />
              Exit Room
            </button>
            <button
              type="button"
              onClick={() => setShowExitMenu(false)}
              className="w-full py-2 text-xs text-slate-400 hover:text-slate-200 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Alone in Game Prompt */}
      {showAlonePrompt && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-amber-500/40 p-6 text-center space-y-4">
            <h3 className="text-xl font-black text-amber-400">
              Still want to play?
            </h3>
            <p className="text-sm text-slate-300">
              You&apos;re the only active player left online at this table.
            </p>
            <div className="flex flex-col gap-2">
              {isLeader && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await returnToLobby(roomCode, room);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition"
                >
                  Back to Lobby / New Game
                </button>
              )}
              <button
                type="button"
                onClick={() => setDismissedAlonePrompt(true)}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm transition"
              >
                Keep Waiting
              </button>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="w-full py-2.5 rounded-xl text-rose-400 hover:bg-rose-500/10 font-semibold text-sm transition"
              >
                Exit Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Rules Modal */}
      {showRules && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-700 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-amber-400 flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                Bluff — Quick Rules
              </h3>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                aria-label="Close rules"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <p>
                <strong className="text-slate-100">Objective:</strong> Be the
                first player to empty your hand.
              </p>
              <p>
                <strong className="text-slate-100">Your Turn (20s):</strong>{" "}
                Select 1–4 cards face-down and declare a Rank (empty pile) or
                claim they match the Target Rank. Or tap <strong>Pass</strong>.
              </p>
              <p>
                <strong className="text-slate-100">Challenge (5s):</strong>{" "}
                After a play, anyone else can tap{" "}
                <strong className="text-rose-400">CALL BLUFF!</strong> First tap
                locks in the challenge.
              </p>
              <p>
                <strong className="text-slate-100">Reveal:</strong> If it was a{" "}
                <strong>LIE</strong>, the active player picks up the entire
                pile. If <strong>TRUE</strong>, the challenger picks it up.
                {room.config.includeJokers && (
                  <span className="text-purple-300">
                    {" "}
                    Jokers count as wild cards!
                  </span>
                )}
              </p>
              <p>
                <strong className="text-slate-100">All Pass:</strong> If
                everyone else passes in a row, the center pile is discarded and
                the last player starts fresh.
              </p>
              <p>
                <strong className="text-slate-100">Winning:</strong> Play your
                last card(s) and survive the 5s Challenge Window (or survive a
                false challenge).
              </p>
            </div>
            {isLeader && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    setShowRules(false);
                    await returnToLobby(roomCode, room);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 transition"
              >
                <RotateCcw className="w-4 h-4" />
                Back to Lobby / New Game
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
