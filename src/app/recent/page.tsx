"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { get, ref } from "firebase/database";
import { db } from "@/lib/firebase";
import { RoomData } from "@/types/game";
import { useAuth } from "@/components/AuthProvider";
import { Page } from "@/components/Page";
import { getRecentRooms } from "@/lib/recentRooms";

interface LiveRoomStatus {
  code: string;
  visitedAt: number;
  exists: boolean;
  status: "lobby" | "playing" | "finished" | "missing";
  onlineCount: number;
  maxParticipants: number;
}

const STATUS_WORDS: Record<LiveRoomStatus["status"], [string, string]> = {
  lobby: ["In the lobby", "text-gold"],
  playing: ["Playing now", "text-verdigris"],
  finished: ["Finished", "text-bone"],
  missing: ["Closed", "text-smoke"],
};

export default function RecentGamesPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [rooms, setRooms] = useState<LiveRoomStatus[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace("/login?redirect=/recent");
      return;
    }

    let cancelled = false;
    const load = async () => {
      const recent = getRecentRooms();
      if (recent.length === 0) {
        if (!cancelled) {
          setRooms([]);
          setLoading(false);
        }
        return;
      }

      const results = await Promise.all(
        recent.map(async (entry): Promise<LiveRoomStatus> => {
          try {
            const [metaSnap, configSnap, playersSnap] = await Promise.all([
              get(ref(db, `rooms/${entry.code}/meta`)),
              get(ref(db, `rooms/${entry.code}/config`)),
              get(ref(db, `rooms/${entry.code}/players`)),
            ]);
            if (!metaSnap.exists()) {
              return {
                code: entry.code,
                visitedAt: entry.visitedAt,
                exists: false,
                status: "missing",
                onlineCount: 0,
                maxParticipants: 0,
              };
            }
            const meta = metaSnap.val() as RoomData["meta"];
            const config = (
              configSnap.exists() ? configSnap.val() : {}
            ) as Partial<RoomData["config"]>;
            const players = (
              playersSnap.exists() ? playersSnap.val() : {}
            ) as NonNullable<RoomData["players"]>;
            const onlineCount = Object.values(players).filter(
              (p) => p && p.uid && p.displayName && p.online
            ).length;
            const metaStatus = meta?.status;
            const status: LiveRoomStatus["status"] =
              metaStatus === "lobby"
                ? "lobby"
                : metaStatus === "finished"
                  ? "finished"
                  : "playing";

            return {
              code: entry.code,
              visitedAt: entry.visitedAt,
              exists: true,
              status,
              onlineCount,
              maxParticipants: config?.maxParticipants ?? 12,
            };
          } catch {
            return {
              code: entry.code,
              visitedAt: entry.visitedAt,
              exists: false,
              status: "missing",
              onlineCount: 0,
              maxParticipants: 0,
            };
          }
        })
      );

      if (!cancelled) {
        setRooms(results);
        setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, router]);

  return (
    <Page title="Recent games" intro="Go back to a room you were in.">
      {loading || authLoading ? (
        <p className="font-display text-2xl italic text-bone" role="status">
          Looking for your rooms
        </p>
      ) : rooms.length === 0 ? (
        <div className="border-y border-seam/60 py-8">
          <p className="font-display text-2xl">Nothing here yet</p>
          <p className="mt-1 text-bone">
            Rooms you create or join are kept on this device.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-seam/60 border-y border-seam/60">
          {rooms.map((r) => {
            const [words, colour] = STATUS_WORDS[r.status];
            return (
              <li
                key={r.code}
                className="flex min-h-20 items-center justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  <p
                    className={`font-display text-3xl font-medium leading-none tracking-[.08em] ${
                      r.exists ? "" : "text-smoke"
                    }`}
                  >
                    {r.code}
                  </p>
                  <p className="numerals mt-1.5 text-sm text-bone">
                    <span className={colour}>{words}</span>
                    {r.exists &&
                      `, ${r.onlineCount} of ${r.maxParticipants} here`}
                  </p>
                </div>
                {r.exists && (
                  <button
                    type="button"
                    onClick={() => router.push(`/room/${r.code}`)}
                    className="plate plate-quiet shrink-0"
                  >
                    Go back in
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
