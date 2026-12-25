"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Users,
  Wifi,
  WifiOff,
  Trophy,
  Layers,
  Sparkles,
} from "lucide-react";
import {
  DeckCountOption,
  GameMode,
  MAX_MAX_PARTICIPANTS,
  MIN_MAX_PARTICIPANTS,
  MIN_PLAYERS_TO_START,
  RoomData,
} from "@/types/game";
import { resolveDeckCount } from "@/lib/bluffEngine";
import {
  leaveRoom,
  startGame,
  switchSpectatorToPlayer,
  updateRoomConfig,
} from "@/lib/roomService";
import { playStartGame, playToggle } from "@/lib/sounds";
import { useAuth } from "@/components/AuthProvider";

interface LobbyViewProps {
  room: RoomData;
  roomCode: string;
  currentUid: string;
  isSpectator: boolean;
}

function PlayerAvatar({
  photoURL,
  displayName,
}: {
  photoURL: string;
  displayName: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!photoURL || failed) {
    return (
      <div className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-sm shrink-0">
        {displayName.charAt(0).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={photoURL}
      alt={displayName}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-9 h-9 rounded-full object-cover border border-slate-600 shrink-0"
    />
  );
}

export function LobbyView({
  room,
  roomCode,
  currentUid,
  isSpectator,
}: LobbyViewProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLeave = async () => {
    setLeaving(true);
    try {
      await leaveRoom(roomCode, room, currentUid, isSpectator);
      router.push("/");
    } catch {
      setLeaving(false);
    }
  };

  const isLeader = room.meta.leaderUid === currentUid;
  const players = Object.entries(room.players || {})
    .filter(([, p]) => p && p.uid && p.displayName && p.online)
    .map(([uid, p]) => ({ ...p, uid: p.uid || uid }))
    .sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
  const spectators = Object.entries(room.spectators || {})
    .filter(([, s]) => s && s.displayName && s.online)
    .map(([uid, s]) => ({ ...s, uid: s.uid || uid }));
  const onlinePlayers = players.filter((p) => p.online);
  const canStart = onlinePlayers.length >= MIN_PLAYERS_TO_START;

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/room/${roomCode}`
      : `https://bluff.app/room/${roomCode}`;

  const handleCopy = async () => {
    playToggle();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(inviteUrl);
      } else {
        throw new Error("Clipboard API unavailable");
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const textArea = document.createElement("textarea");
        textArea.value = inviteUrl;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore if browser blocks copy completely
      }
    }
  };

  const handleStart = async () => {
    if (!isLeader || !canStart) return;
    setStarting(true);
    setError(null);
    playStartGame();
    try {
      await startGame(roomCode, room);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start game.");
    } finally {
      setStarting(false);
    }
  };

  const recommendedDecks = resolveDeckCount(
    room.config.deckCount,
    Math.max(3, players.length)
  );

  return (
    <div
      className={`min-h-screen theme-${
        room.config.tableTheme ?? "emerald"
      } text-slate-50 pb-10`}
    >
      <div className="max-w-md mx-auto px-4 pt-5 space-y-5">
        {/* Room Code & Share Card */}
        <div className="rounded-3xl bg-black/35 backdrop-blur border gold-rim p-5 text-center space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="uppercase tracking-wider font-semibold">
              Room Lobby
            </span>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">
                {players.length} / {room.config.maxParticipants}
              </span>
              <button
                type="button"
                disabled={leaving}
                onClick={handleLeave}
                className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 hover:bg-rose-500/20 hover:text-rose-300 text-slate-400 transition"
                title="Leave room"
              >
                <LogOut className="w-3 h-3" />
                Leave
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs text-slate-400 mb-1">Room Code</p>
            <div
              className={`text-4xl font-black tracking-[0.22em] font-mono ${
                room.config.tableTheme === "navy"
                  ? "text-sky-300"
                  : room.config.tableTheme === "crimson"
                  ? "text-rose-300"
                  : room.config.tableTheme === "emerald"
                  ? "text-emerald-300"
                  : "text-amber-300"
              }`}
            >
              {roomCode}
            </div>
          </div>

          <div className="flex justify-center">
            <div className="bg-white p-3 rounded-xl shadow-inner">
              <QRCodeSVG value={inviteUrl} size={136} level="M" />
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-[0.98] transition text-sm font-medium"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-400">Invite Link Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-300" />
                <span>Copy Invite Link</span>
              </>
            )}
          </button>
        </div>

        {/* Spectator Banner */}
        {isSpectator && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-sm text-amber-200 text-center space-y-2.5">
            <p>
              You joined as a <strong>Spectator</strong>. You&apos;ll be able to
              watch live reveals and send reactions once the game begins.
            </p>
            {user && players.length < room.config.maxParticipants && (
              <button
                type="button"
                onClick={() => switchSpectatorToPlayer(roomCode, user)}
                className="w-full py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition active:scale-[0.98]"
              >
                Slot Available — Join as Player!
              </button>
            )}
          </div>
        )}

        {/* Room Leader Controls */}
        {isLeader && (
          <div className="rounded-2xl bg-slate-900 border border-amber-500/30 p-4 space-y-4">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
              <Crown className="w-4 h-4" />
              <span>Room Leader Controls</span>
            </div>

            {/* Max Participants */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" /> Max Participants
                </span>
                <span className="font-bold text-amber-400">
                  {room.config.maxParticipants}
                </span>
              </div>
              <input
                type="range"
                min={Math.max(MIN_MAX_PARTICIPANTS, players.length)}
                max={MAX_MAX_PARTICIPANTS}
                value={Math.max(room.config.maxParticipants, players.length)}
                onChange={(e) =>
                  updateRoomConfig(roomCode, {
                    maxParticipants: Math.max(
                      MIN_MAX_PARTICIPANTS,
                      players.length,
                      Number(e.target.value)
                    ),
                  })
                }
                className="w-full accent-amber-400"
              />
            </div>

            {/* Game Mode */}
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs text-slate-300">
                <Trophy className="w-3.5 h-3.5" /> Game Mode
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(["classic", "tournament"] as GameMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      playToggle();
                      updateRoomConfig(roomCode, { mode });
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold capitalize border transition ${
                      room.config.mode === mode
                        ? "bg-amber-400 text-slate-950 border-amber-400"
                        : "bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700"
                    }`}
                  >
                    {mode === "classic" ? "Classic (1 Table)" : "Tournament Pods"}
                  </button>
                ))}
              </div>
            </div>

            {/* Number of Decks */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" /> Number of Decks
                </span>
                <span className="text-slate-400">
                  {room.config.deckCount === "auto"
                    ? `Auto (${recommendedDecks} deck${recommendedDecks > 1 ? "s" : ""})`
                    : `${room.config.deckCount} deck${Number(room.config.deckCount) > 1 ? "s" : ""}`}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {(["auto", 1, 2, 3, 4, 5, 6] as DeckCountOption[]).map(
                  (opt) => (
                    <button
                      key={String(opt)}
                      type="button"
                      onClick={() => {
                        playToggle();
                        updateRoomConfig(roomCode, { deckCount: opt });
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-bold uppercase border transition ${
                        room.config.deckCount === opt
                          ? "bg-emerald-500 text-slate-950 border-emerald-400"
                          : "bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      {opt === "auto" ? "Auto" : opt}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Table Felt Theme */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Table Theme</span>
                <span className="font-bold text-amber-400 capitalize">
                  {room.config.tableTheme ?? "emerald"}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "emerald", label: "Emerald", dot: "bg-emerald-500" },
                    { id: "navy", label: "Navy", dot: "bg-sky-500" },
                    { id: "crimson", label: "Crimson", dot: "bg-rose-500" },
                    { id: "midnight", label: "Gold", dot: "bg-amber-400" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playToggle();
                      updateRoomConfig(roomCode, { tableTheme: t.id });
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border flex items-center justify-center gap-1 transition ${
                      (room.config.tableTheme ?? "emerald") === t.id
                        ? "bg-amber-400 text-slate-950 border-amber-400"
                        : "bg-slate-800 text-slate-300 border-slate-700"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${t.dot}`} />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Turn Timer */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Time per Turn</span>
                <span className="font-bold text-amber-400">
                  {(room.config.turnDurationSec ?? 20) === 0
                    ? "No Limit"
                    : `${room.config.turnDurationSec ?? 20}s`}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {[0, 10, 15, 20, 30, 45].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      playToggle();
                      updateRoomConfig(roomCode, { turnDurationSec: sec });
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-bold border transition ${
                      (room.config.turnDurationSec ?? 20) === sec
                        ? "bg-amber-400 text-slate-950 border-amber-400"
                        : "bg-slate-800 text-slate-300 border-slate-700"
                    }`}
                  >
                    {sec === 0 ? "Off" : `${sec}s`}
                  </button>
                ))}
              </div>
            </div>

            {/* Include Jokers */}
            <label className="flex items-center justify-between cursor-pointer pt-1">
              <span className="flex items-center gap-1.5 text-xs text-slate-300">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Include Jokers (Wild Cards)
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={room.config.includeJokers}
                onClick={() => {
                  playToggle();
                  updateRoomConfig(roomCode, {
                    includeJokers: !room.config.includeJokers,
                  });
                }}
                className={`w-11 h-6 rounded-full transition relative ${
                  room.config.includeJokers ? "bg-purple-500" : "bg-slate-700"
                }`}
              >
                <span
                  className={`absolute left-0 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    room.config.includeJokers
                      ? "translate-x-[22px]"
                      : "translate-x-0.5"
                  }`}
                />
              </button>
            </label>

            {error && (
              <p className="text-xs text-rose-400 text-center">{error}</p>
            )}

            <button
              type="button"
              disabled={!canStart || starting}
              onClick={handleStart}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-base transition active:scale-[0.98]"
            >
              <Play className="w-5 h-5 fill-current" />
              {starting
                ? "Dealing Cards..."
                : canStart
                ? `Start Game (${onlinePlayers.length} Online)`
                : `Need ${MIN_PLAYERS_TO_START} Online (${onlinePlayers.length}/${MIN_PLAYERS_TO_START})`}
            </button>
          </div>
        )}

        {/* Non-leader Game Info Summary */}
        {!isLeader && (
          <div className="rounded-xl bg-slate-900 border border-slate-800 px-4 py-3 flex items-center justify-between text-xs text-slate-400">
            <span className="capitalize">
              Mode: <strong className="text-slate-200">{room.config.mode}</strong>
            </span>
            <span>
              Decks:{" "}
              <strong className="text-slate-200 uppercase">
                {room.config.deckCount}
              </strong>
            </span>
            <span>
              Jokers:{" "}
              <strong className="text-slate-200">
                {room.config.includeJokers ? "On" : "Off"}
              </strong>
            </span>
          </div>
        )}

        {/* Joined Players List */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Players ({players.length})
          </h2>
          <div className="space-y-2">
            {players.map((p) => (
              <div
                key={p.uid}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/70"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar
                    photoURL={p.photoURL}
                    displayName={p.displayName}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-sm truncate">
                        {p.displayName}
                      </span>
                      {p.uid === room.meta.leaderUid && (
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                      {p.uid === currentUid && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">
                          You
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className="flex items-center gap-1 text-[11px] shrink-0">
                  {p.online ? (
                    <>
                      <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Online</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-slate-500" />
                      <span className="text-slate-500">Offline</span>
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>

          {spectators.length > 0 && (
            <div className="pt-2 border-t border-slate-800">
              <p className="text-[11px] text-slate-400 mb-2">
                Spectators ({spectators.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {spectators.map((s) => (
                  <span
                    key={s.uid}
                    className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-300"
                  >
                    {s.displayName}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
