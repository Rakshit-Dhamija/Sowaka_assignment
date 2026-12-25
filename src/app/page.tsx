"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Plus, ArrowRight, Spade, Clock, Sparkles } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { createRoom } from "@/lib/roomService";

export default function HomePage() {
  const router = useRouter();
  const { user, loading, configured, signInWithGoogle, signOut } = useAuth();
  const [joinCode, setJoinCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateRoom = async () => {
    setError(null);
    if (!user) {
      router.push("/login?redirect=/");
      return;
    }
    setCreating(true);
    try {
      const code = await createRoom(user);
      router.push(`/room/${code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create room.");
      setCreating(false);
    }
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length !== 6) {
      setError("Please enter a valid 6-character room code.");
      return;
    }
    setError(null);
    if (!user) {
      router.push(`/login?redirect=/room/${cleaned}`);
      return;
    }
    router.push(`/room/${cleaned}`);
  };

  return (
    <div className="min-h-[100dvh] felt-surface text-slate-50 flex flex-col items-center justify-center px-5 py-10 relative overflow-hidden">
      {/* Animated Floating Fanned Cards Backdrop */}
      <div className="pointer-events-none absolute top-12 inset-x-0 flex justify-center opacity-30">
        <div className="flex items-center justify-center animate-float-slow">
          <div className="w-20 h-28 rounded-xl card-back-ornate border-2 border-amber-300/50 -rotate-[22deg] -mr-8 shadow-2xl" />
          <div className="w-20 h-28 rounded-xl bg-[#faf7f0] border-2 border-amber-300/60 rotate-[-6deg] -mr-8 shadow-2xl flex items-center justify-center text-rose-600 text-3xl font-black">
            ♥
          </div>
          <div className="w-20 h-28 rounded-xl bg-[#faf7f0] border-2 border-amber-300/60 rotate-[10deg] -mr-8 shadow-2xl flex items-center justify-center text-slate-900 text-3xl font-black">
            ♠
          </div>
          <div className="w-20 h-28 rounded-xl card-back-ornate border-2 border-amber-300/50 rotate-[24deg] shadow-2xl" />
        </div>
      </div>

      <div className="relative z-10 max-w-sm w-full space-y-7">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 shadow-[0_10px_30px_rgba(251,191,36,0.3)] mb-2">
            <Spade className="w-9 h-9 text-emerald-950 fill-current" />
          </div>
          <h1 className="text-5xl font-black tracking-[0.14em] text-amber-300 drop-shadow">
            BLUFF
          </h1>
          <p className="text-sm text-emerald-100/75">
            Fast multiplayer deception for workplace breaks &amp; office tournaments.
          </p>
        </div>

        {/* Auth status bar */}
        {!loading && user && (
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full border border-slate-700"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-xs">
                  {(user.displayName || "P").charAt(0).toUpperCase()}
                </div>
              )}
              <span className="text-sm font-medium truncate">
                {user.displayName || user.email}
              </span>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="p-1.5 text-slate-400 hover:text-slate-200 transition"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}

        {!configured && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200">
            Firebase environment variables are not set yet. Copy{" "}
            <code className="font-mono bg-slate-900 px-1 rounded">
              .env.example
            </code>{" "}
            to{" "}
            <code className="font-mono bg-slate-900 px-1 rounded">
              .env.local
            </code>{" "}
            to enable Google OAuth and Realtime Database.
          </div>
        )}

        {/* Primary Actions */}
        <div className="space-y-4">
          <button
            type="button"
            disabled={loading || creating}
            onClick={handleCreateRoom}
            className="w-full py-4 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50 text-slate-950 font-black text-lg flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20"
          >
            <Plus className="w-5 h-5 stroke-[3]" />
            {creating ? "Creating Room..." : "Create Room"}
          </button>

          <div className="flex items-center gap-3">
            <div className="border-t border-emerald-400/20 flex-1" />
            <span className="text-[11px] font-semibold text-emerald-200/60 uppercase tracking-widest whitespace-nowrap shrink-0">
              or join
            </span>
            <div className="border-t border-emerald-400/20 flex-1" />
          </div>

          <form onSubmit={handleJoinRoom} className="space-y-3">
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ENTER 6-CHAR CODE"
              suppressHydrationWarning
              className="w-full py-3.5 px-4 rounded-2xl bg-slate-900 border border-slate-800 focus:border-amber-400 focus:outline-none text-center font-mono text-xl font-bold tracking-[0.2em] placeholder:text-slate-600 placeholder:tracking-normal placeholder:text-sm uppercase"
            />
            <button
              type="submit"
              disabled={loading || joinCode.trim().length !== 6}
              className="w-full py-3.5 px-5 rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 font-bold text-base flex items-center justify-center gap-2 transition active:scale-[0.98]"
            >
              Join Room
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <button
            type="button"
            suppressHydrationWarning
            onClick={() => router.push("/recent")}
            className="w-full py-3 px-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 font-semibold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
          >
            <Clock className="w-4 h-4 text-amber-400" />
            Recent Games &amp; Rejoin
          </button>

          <button
            type="button"
            suppressHydrationWarning
            onClick={() => router.push("/demo")}
            className="w-full py-3 px-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/15 text-amber-300 font-semibold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
          >
            <Sparkles className="w-4 h-4" />
            Play Tutorial (No Login)
          </button>

          {!loading && !user && configured && (
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className="w-full py-2.5 text-xs text-slate-400 hover:text-slate-200 underline underline-offset-4"
            >
              Sign in with Google first
            </button>
          )}
        </div>

        {error && (
          <p className="text-xs text-rose-400 text-center bg-rose-500/10 border border-rose-500/20 rounded-xl p-2.5">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
