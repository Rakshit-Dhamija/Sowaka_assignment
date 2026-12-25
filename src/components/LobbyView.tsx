"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Check, ChevronLeft, Copy, Crown } from "lucide-react";
import {
  DEFAULT_TABLE_THEME,
  DeckCountOption,
  GameMode,
  MAX_MAX_PARTICIPANTS,
  MIN_MAX_PARTICIPANTS,
  MIN_PLAYERS_TO_START,
  RoomConfig,
  RoomData,
  TableTheme,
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
import { Mask, MaskName, assignMasks } from "@/components/art/masks";
import { Choice, Slider, Toggle } from "@/components/controls";

const MODES: readonly (readonly [GameMode, string])[] = [
  ["classic", "One table"],
  ["tournament", "Tournament"],
];
const DECKS: readonly (readonly [DeckCountOption, string])[] = [
  ["auto", "Auto"],
  [1, "1"],
  [2, "2"],
  [3, "3"],
  [4, "4"],
  [5, "5"],
  [6, "6"],
];
const TURN_TIMES: readonly (readonly [number, string])[] = [
  [0, "Off"],
  [10, "10 s"],
  [15, "15 s"],
  [20, "20 s"],
  [30, "30 s"],
  [45, "45 s"],
];
const THEMES: readonly (readonly [TableTheme, string])[] = [
  ["crimson", "Crimson"],
  ["emerald", "Emerald"],
  ["navy", "Navy"],
  ["midnight", "Gold"],
];

interface LobbyViewProps {
  room: RoomData;
  roomCode: string;
  currentUid: string;
  isSpectator: boolean;
}

/** Their Google profile picture, with an initial circle as fallback. */
function PlayerFace({
  photoURL,
  displayName,
}: {
  mask?: MaskName;
  photoURL: string;
  displayName?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative shrink-0">
      {photoURL && !failed ? (
        <img
          src={photoURL}
          alt={displayName || "Player"}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-11 rounded-full object-cover ring-2 ring-gold/40 shadow"
        />
      ) : (
        <span className="size-11 rounded-full bg-gradient-to-br from-stone-800 to-stone-950 ring-2 ring-gold/40 flex items-center justify-center font-sans font-extrabold text-ivory text-base shadow">
          {(displayName || "P").charAt(0).toUpperCase()}
        </span>
      )}
    </span>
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

  const decks = resolveDeckCount(
    room.config.deckCount,
    Math.max(3, players.length)
  );
  const masks = assignMasks(room.players);
  const theme = room.config.tableTheme ?? DEFAULT_TABLE_THEME;

  const change = (config: Partial<RoomConfig>) => {
    if (!isLeader) return;
    playToggle();
    updateRoomConfig(roomCode, config);
  };

  return (
    <main className="scene flex flex-col" data-felt={theme}>
      <div className="mx-auto w-full max-w-5xl flex-1 px-5 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
        <button
          type="button"
          disabled={leaving}
          onClick={handleLeave}
          className="icon-button -ml-3"
          title="Leave the room"
          aria-label="Leave the room"
        >
          <ChevronLeft className="size-6" strokeWidth={1.7} />
        </button>

        <div className="mt-4 grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-16">
          <div className="min-w-0">
            <h1 className="text-lg text-bone">Your room is</h1>
            <p className="mt-1 font-display text-[clamp(3rem,15.5vw,6rem)] font-medium leading-none tracking-[.05em]">
              {roomCode}
            </p>
            <div className="mt-6 flex items-center gap-5">
              <div className="rounded-[3px] bg-[#f7f0e2] p-2.5">
                <QRCodeSVG
                  value={inviteUrl}
                  size={104}
                  level="M"
                  bgColor="#f7f0e2"
                  fgColor="#1a0d10"
                />
              </div>
              <div className="min-w-0">
                <p className="mb-3 text-sm text-bone">
                  Scan it, send the link, or read out the code.
                </p>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="plate plate-ivory"
                >
                  {copied ? (
                    <Check className="size-[18px]" strokeWidth={1.7} />
                  ) : (
                    <Copy className="size-[18px]" strokeWidth={1.7} />
                  )}
                  {copied ? "Link copied" : "Copy invite link"}
                </button>
              </div>
            </div>

            {isSpectator && (
              <div className="notice mt-8 sm:flex sm:items-center sm:justify-between sm:gap-5">
                <p>
                  You are here to watch. You can follow every reveal and react
                  once the game begins.
                </p>
                {user && players.length < room.config.maxParticipants && (
                  <button
                    type="button"
                    onClick={() => switchSpectatorToPlayer(roomCode, user)}
                    className="plate plate-crimson mt-3 w-full shrink-0 sm:mt-0 sm:w-auto"
                  >
                    Take a free seat
                  </button>
                )}
              </div>
            )}

            <h2 className="mb-2 mt-10 flex items-baseline justify-between font-display text-2xl font-medium">
              In the room
              <span className="numerals font-sans text-sm text-bone">
                {players.length} of {room.config.maxParticipants}
              </span>
            </h2>
            <ul className="divide-y divide-seam/60 border-y border-seam/60">
              {players.map((p) => (
                <li
                  key={p.uid}
                  className="flex min-h-[4.5rem] items-center gap-4 py-2"
                >
                  <PlayerFace
                    mask={masks[p.uid] ?? "fox"}
                    photoURL={p.photoURL}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-medium">
                      {p.displayName}
                    </p>
                    {p.uid === currentUid && (
                      <p className="text-sm text-smoke">You</p>
                    )}
                  </div>
                  {p.uid === room.meta.leaderUid && (
                    <span className="flex shrink-0 items-center gap-1.5 text-sm text-gold">
                      <Crown className="size-[18px]" strokeWidth={1.7} /> Host
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {spectators.length > 0 && (
              <p className="mt-4 text-sm text-bone">
                Watching: {spectators.map((s) => s.displayName).join(", ")}
              </p>
            )}
          </div>

          <section aria-labelledby="house-rules" className="min-w-0 lg:pt-1">
            <h2 id="house-rules" className="font-display text-2xl font-medium">
              House rules
            </h2>
            {!isLeader && (
              <p className="mt-1 text-sm text-smoke">The host chooses these.</p>
            )}
            <div className="mt-4 grid gap-6">
              <Choice
                label="The game"
                value={room.config.mode}
                options={MODES}
                disabled={!isLeader}
                onChange={(mode) => change({ mode })}
                note={
                  room.config.mode === "classic"
                    ? "Everyone sits together. The first one out of cards wins."
                    : "Tables of up to six. The first two out of cards go through, until one table is left."
                }
              />
              <Slider
                label="Most players"
                min={Math.max(MIN_MAX_PARTICIPANTS, players.length)}
                max={MAX_MAX_PARTICIPANTS}
                value={Math.max(room.config.maxParticipants, players.length)}
                disabled={!isLeader}
                onChange={(value) =>
                  updateRoomConfig(roomCode, {
                    maxParticipants: Math.max(
                      MIN_MAX_PARTICIPANTS,
                      players.length,
                      value
                    ),
                  })
                }
              />
              <Choice
                label="Decks of cards"
                value={room.config.deckCount}
                options={DECKS}
                disabled={!isLeader}
                onChange={(deckCount) => change({ deckCount })}
                note={
                  room.config.deckCount === "auto" &&
                  room.config.mode === "classic" &&
                  `${decks === 1 ? "One deck" : `${decks} decks`} for the people here now.`
                }
              />
              <Choice
                label="Time for each turn"
                value={room.config.turnDurationSec ?? 20}
                options={TURN_TIMES}
                disabled={!isLeader}
                onChange={(turnDurationSec) => change({ turnDurationSec })}
              />
              <Choice
                label="The felt"
                value={theme}
                options={THEMES.map(
                  ([id, name]) =>
                    [
                      id,
                      <React.Fragment key={id}>
                        <i className="swatch" data-felt={id} />
                        {name}
                      </React.Fragment>,
                    ] as const
                )}
                disabled={!isLeader}
                onChange={(tableTheme) => change({ tableTheme })}
              />
              <Toggle
                label="Jokers"
                detail="They count as any rank."
                checked={room.config.includeJokers}
                disabled={!isLeader}
                onChange={(includeJokers) => change({ includeJokers })}
              />
            </div>
          </section>
        </div>
      </div>

      <footer className="sticky bottom-0 z-10 border-t border-seam/70 bg-soot/95 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-5 sm:flex-row sm:items-center sm:justify-between">
          <p
            className={`text-center sm:text-left ${error ? "text-[#ff8d98]" : "text-bone"}`}
            role="status"
          >
            {error ?? waitingFor()}
          </p>
          {isLeader && (
            <button
              type="button"
              disabled={!canStart || starting}
              onClick={handleStart}
              className="plate plate-crimson min-h-14 text-lg sm:min-w-56"
            >
              {starting ? "Dealing" : "Deal the cards"}
            </button>
          )}
        </div>
      </footer>
    </main>
  );

  function waitingFor() {
    const missing = MIN_PLAYERS_TO_START - onlinePlayers.length;
    if (missing > 0) {
      return `Waiting for ${missing} more ${missing === 1 ? "player" : "players"}.`;
    }
    return isLeader
      ? `${onlinePlayers.length} players are here.`
      : "Waiting for the host to deal.";
  }
}
