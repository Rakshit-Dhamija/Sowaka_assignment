"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { onValue, ref } from "firebase/database";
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
import { Page, Waiting } from "@/components/Page";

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
    const patchTable = (
      partial: Partial<NonNullable<RoomData["tables"]>[string]>
    ) => {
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
    return <Waiting>Finding room {roomCode}</Waiting>;
  }

  if (joinStatus === "not_found") {
    return (
      <Page
        title="No such room"
        intro={
          <>
            Nobody has a room open with the code{" "}
            <strong className="text-ivory">{roomCode}</strong>. Check it with
            whoever sent it to you.
          </>
        }
      >
        <button
          type="button"
          onClick={() => router.push("/")}
          className="plate plate-crimson min-h-14 w-full text-lg sm:w-auto sm:min-w-64"
        >
          Back to the start
        </button>
      </Page>
    );
  }

  if (joinStatus === "full") {
    return (
      <Page
        title="Every seat is taken"
        intro={
          <>
            Room <strong className="text-ivory">{roomCode}</strong> is full. You
            can still come in and watch.
          </>
        }
      >
        <div className="grid gap-3 sm:max-w-xs">
          <button
            type="button"
            onClick={handleJoinAsSpectator}
            className="plate plate-crimson min-h-14 text-lg"
          >
            Watch the game
          </button>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="plate plate-quiet"
          >
            Back to the start
          </button>
        </div>
      </Page>
    );
  }

  if (!room) {
    return <Waiting>Opening the room</Waiting>;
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
    return <Waiting>Setting the table</Waiting>;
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
