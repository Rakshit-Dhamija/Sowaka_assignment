"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { onValue, ref } from "firebase/database";
import { Eye, Home, Users } from "lucide-react";
import { db } from "@/lib/firebase";
import { Card, RoomData } from "@/types/game";
import { useAuth } from "@/components/AuthProvider";
import {
  attachPresence,
  joinRoom,
  transferLeadershipIfNeeded,
} from "@/lib/roomService";
import { saveRecentRoom } from "@/lib/recentRooms";
import { LobbyView } from "@/components/LobbyView";
import { GameTable } from "@/components/GameTable";

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const roomCode = (params.code || "").toUpperCase();
  const { user, loading: authLoading } = useAuth();

  const [room, setRoom] = useState<RoomData | null>(null);
  const [myHand, setMyHand] = useState<Card[]>([]);
  const [joinStatus, setJoinStatus] = useState<
    "joining" | "ready" | "full" | "not_found" | "spectator"
  >("joining");

  // Protect route: redirect unauthenticated users to /login?redirect=/room/[code]
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?redirect=/room/${roomCode}`);
    }
  }, [authLoading, user, roomCode, router]);

  // Attempt to join the room once authenticated
  useEffect(() => {
    if (!user || !roomCode) return;
    let cancelled = false;

    const init = async () => {
      const result = await joinRoom(roomCode, user, false);
      if (cancelled) return;
      if (result.status === "full") {
        setJoinStatus("full");
      } else if (result.status === "not_found") {
        setJoinStatus("not_found");
      } else if (result.status === "spectator") {
        saveRecentRoom(roomCode);
        setJoinStatus("spectator");
      } else {
        saveRecentRoom(roomCode);
        setJoinStatus("ready");
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [user, roomCode]);

  // Presence tracking via onDisconnect()
  useEffect(() => {
    if (!user || !roomCode) return;
    if (joinStatus !== "ready" && joinStatus !== "spectator") return;
    const isSpectator = joinStatus === "spectator";
    return attachPresence(roomCode, user.uid, isSpectator);
  }, [user, roomCode, joinStatus]);

  // Subscribe to live public room subtrees (keeps privateHands locked down)
  useEffect(() => {
    if (!user || !roomCode) return;
    const base = `rooms/${roomCode}`;
    const unsubs = [
      onValue(ref(db, `${base}/meta`), (snap) => {
        if (!snap.exists()) return;
        setRoom((prev) => ({
          meta: snap.val(),
          config: prev?.config ?? {
            maxParticipants: 12,
            mode: "classic",
            deckCount: "auto",
            includeJokers: false,
            turnDurationSec: 20,
          },
          players: prev?.players,
          spectators: prev?.spectators,
          tournament: prev?.tournament,
          reactions: prev?.reactions,
          tables: prev?.tables,
        }));
      }),
      onValue(ref(db, `${base}/config`), (snap) => {
        if (!snap.exists()) return;
        setRoom((prev) => (prev ? { ...prev, config: snap.val() } : prev));
      }),
      onValue(ref(db, `${base}/players`), (snap) => {
        const players = snap.exists() ? snap.val() : {};
        setRoom((prev) => {
          if (!prev) return prev;
          const next = { ...prev, players };
          transferLeadershipIfNeeded(roomCode, next, user.uid);
          return next;
        });
      }),
      onValue(ref(db, `${base}/spectators`), (snap) => {
        const spectators = snap.exists() ? snap.val() : {};
        setRoom((prev) => (prev ? { ...prev, spectators } : prev));
      }),
      onValue(ref(db, `${base}/tournament`), (snap) => {
        const tournament = snap.exists() ? snap.val() : undefined;
        setRoom((prev) => (prev ? { ...prev, tournament } : prev));
      }),
      onValue(ref(db, `${base}/reactions`), (snap) => {
        const reactions = snap.exists() ? snap.val() : {};
        setRoom((prev) => (prev ? { ...prev, reactions } : prev));
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user, roomCode]);

  // Determine the user's active table (if playing)
  const myPlayer = user ? room?.players?.[user.uid] : undefined;
  const activeTableId =
    myPlayer?.tableId ||
    room?.tournament?.podIds?.[0] ||
    (room?.tables ? Object.keys(room.tables)[0] : undefined);

  // Subscribe to the active table's public nodes (never privateHands of others)
  useEffect(() => {
    if (!user || !roomCode || !activeTableId) return;
    const tBase = `rooms/${roomCode}/tables/${activeTableId}`;
    const patchTable = (partial: Partial<NonNullable<RoomData["tables"]>[string]>) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const existing = prev.tables?.[activeTableId] ?? {
          state: {
            tableId: activeTableId,
            podIndex: 0,
            phase: "playing",
            turnOrder: [],
            activeTurnUid: null,
            lastPlayerUid: null,
            targetRank: null,
            consecutivePasses: 0,
            centerPileCount: 0,
            turnExpiresAt: null,
            challengeExpiresAt: null,
            revealExpiresAt: null,
            winners: [],
            advanceCount: 1,
          },
        };
        return {
          ...prev,
          tables: {
            ...(prev.tables || {}),
            [activeTableId]: { ...existing, ...partial },
          },
        };
      });
    };

    const unsubs = [
      onValue(ref(db, `${tBase}/state`), (snap) => {
        if (snap.exists()) patchTable({ state: snap.val() });
      }),
      onValue(ref(db, `${tBase}/lastPlay`), (snap) => {
        patchTable({ lastPlay: snap.exists() ? snap.val() : null });
      }),
      onValue(ref(db, `${tBase}/challengeLock`), (snap) => {
        patchTable({ challengeLock: snap.exists() ? snap.val() : null });
      }),
      onValue(ref(db, `${tBase}/playerCardCounts`), (snap) => {
        patchTable({ playerCardCounts: snap.exists() ? snap.val() : {} });
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user, roomCode, activeTableId]);

  // Subscribe privately to own hand only
  useEffect(() => {
    if (!user || !roomCode || !activeTableId) {
      setMyHand([]);
      return;
    }
    const handRef = ref(
      db,
      `rooms/${roomCode}/tables/${activeTableId}/privateHands/${user.uid}`
    );
    return onValue(handRef, (snap) => {
      setMyHand(snap.exists() ? (snap.val() as Card[]) : []);
    });
  }, [user, roomCode, activeTableId]);

  const handleJoinAsSpectator = async () => {
    if (!user) return;
    await joinRoom(roomCode, user, true);
    setJoinStatus("spectator");
  };

  if (authLoading || !user || joinStatus === "joining") {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Entering room {roomCode}...
      </div>
    );
  }

  if (joinStatus === "not_found") {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col items-center justify-center px-5 text-center space-y-4">
        <h1 className="text-2xl font-black">Room Not Found</h1>
        <p className="text-sm text-slate-400">
          No active room exists with code{" "}
          <span className="font-mono text-amber-400">{roomCode}</span>.
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-sm flex items-center gap-2"
        >
          <Home className="w-4 h-4" /> Back Home
        </button>
      </div>
    );
  }

  if (joinStatus === "full") {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col items-center justify-center px-5 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
          <Users className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-black">Room Full</h1>
          <p className="text-sm text-slate-400">
            Room <span className="font-mono text-amber-400">{roomCode}</span>{" "}
            has reached its maximum player limit.
          </p>
        </div>
        <div className="flex flex-col gap-2 w-full max-w-xs">
          <button
            type="button"
            onClick={handleJoinAsSpectator}
            className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
          >
            <Eye className="w-4 h-4" /> Join as Spectator
          </button>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm"
          >
            Back Home
          </button>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Syncing room state...
      </div>
    );
  }

  const activeTable = activeTableId ? room.tables?.[activeTableId] : undefined;
  const notInTurnOrder = Boolean(
    room.meta.status !== "lobby" &&
      activeTable?.state?.turnOrder?.length &&
      !activeTable.state.turnOrder.includes(user.uid)
  );
  const isSpectator =
    Boolean(room.spectators?.[user.uid]) ||
    (!myPlayer?.uid && joinStatus === "spectator") ||
    Boolean(myPlayer?.eliminated) ||
    notInTurnOrder;

  if (room.meta.status === "lobby") {
    return (
      <LobbyView
        room={room}
        roomCode={roomCode}
        currentUid={user.uid}
        isSpectator={isSpectator}
      />
    );
  }

  if (!activeTable) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
        Preparing your table...
      </div>
    );
  }

  return (
    <GameTable
      room={room}
      roomCode={roomCode}
      table={activeTable}
      myHand={myHand}
      currentUser={user}
      isSpectator={isSpectator}
    />
  );
}
