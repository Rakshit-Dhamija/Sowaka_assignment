"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { get, ref } from "firebase/database";
import { ArrowLeft, ArrowRight, Clock, Users } from "lucide-react";
import { db } from "@/lib/firebase";
import { RoomData } from "@/types/game";
import { useAuth } from "@/components/AuthProvider";
import { getRecentRooms } from "@/lib/recentRooms";

interface LiveRoomStatus {
  code: string;
  visitedAt: number;
  exists: boolean;
  status: "lobby" | "playing" | "finished" | "missing";
  onlineCount: number;
  maxParticipants: number;
}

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
            const config = (configSnap.exists() ? configSnap.val() : {}) as Partial<
              RoomData["config"]
            >;
            const players = (playersSnap.exists()
              ? playersSnap.val()
              : {}) as NonNullable<RoomData["players"]>;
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
    <div className="min-h-screen felt-surface text-slate-50 px-5 py-8">
      <div className="max-w-sm mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="p-2 rounded-xl bg-emerald-950/80 border border-amber-300/25 hover:bg-emerald-900/80 transition"
            aria-label="Back home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-black text-amber-300">Recent Games</h1>
            <p className="text-xs text-emerald-100/70">
              Jump back into an active lobby or match
            </p>
          </div>
        </div>

        {loading || authLoading ? (
          <div className="text-center text-sm text-slate-400 py-10">
            Checking recent rooms...
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center space-y-2">
            <Clock className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-300">
              No recent games yet
            </p>
            <p className="text-xs text-slate-500">
              Rooms you create or join will appear here for quick rejoin.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {rooms.map((r) => (
              <div
                key={r.code}
                className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-lg font-black text-amber-400 tracking-wider">
                      {r.code}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        r.status === "lobby"
                          ? "bg-amber-500/15 text-amber-300"
                          : r.status === "playing"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : r.status === "finished"
                          ? "bg-sky-500/15 text-sky-300"
                          : "bg-slate-800 text-slate-500"
                      }`}
                    >
                      {r.status === "lobby"
                        ? "In Lobby"
                        : r.status === "playing"
                        ? "In Progress"
                        : r.status === "finished"
                        ? "Finished"
                        : "Closed"}
                    </span>
                  </div>
                  {r.exists && (
                    <p className="text-xs text-slate-400 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {r.onlineCount} online · max {r.maxParticipants}
                    </p>
                  )}
                </div>

                {r.exists && (
                  <button
                    type="button"
                    onClick={() => router.push(`/room/${r.code}`)}
                    className="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition active:scale-95"
                  >
                    Rejoin
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
