"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Teaser } from "@/components/Teaser";
import { Wordmark } from "@/components/Wordmark";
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
    <main className="scene landing">
      <div className="landing-lamp" aria-hidden="true" />
      <div className="landing-table" aria-hidden="true" />

      <div className="landing-grid">
        <header className="landing-title">
          <h1 className="pb-[.17em] text-[clamp(5.5rem,27vw,13rem)] leading-[.8] tracking-[-.035em]">
            <Wordmark />
          </h1>
          <p className="mt-4 max-w-[34ch] text-bone sm:mt-5 sm:text-xl">
            Put your cards face down. Say what they are. Hope nobody calls it.
          </p>
        </header>

        <Teaser />

        <div className="landing-actions grid gap-[.7rem]">
          {!configured && (
            <p className="notice">
              Rooms are off until Firebase is set up. Copy{" "}
              <code>.env.example</code> to <code>.env.local</code> and fill in
              your keys.
            </p>
          )}
          {error && (
            <p className="notice notice-problem" role="alert">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={loading || creating}
            onClick={handleCreateRoom}
            className="plate plate-crimson min-h-14 w-full text-lg"
          >
            {creating ? "Opening a room" : "Create a room"}
          </button>

          <form onSubmit={handleJoinRoom} className="flex gap-3">
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Room code"
              aria-label="Room code"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              suppressHydrationWarning
              className="field code-field placeholder:font-sans placeholder:text-base placeholder:normal-case placeholder:tracking-normal"
            />
            <button
              type="submit"
              disabled={loading || joinCode.trim().length !== 6}
              className="plate plate-ivory shrink-0"
            >
              Join
            </button>
          </form>

          <nav
            className="flex items-center justify-between gap-4"
            aria-label="More"
          >
            <span className="flex gap-5">
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => router.push("/demo")}
                className="text-link"
              >
                Tutorial
              </button>
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => router.push("/recent")}
                className="text-link"
              >
                Recent games
              </button>
            </span>
            {!loading && user && (
              <button
                type="button"
                onClick={signOut}
                className="text-link min-w-0 gap-2"
                title={`Signed in as ${user.displayName || user.email}`}
              >
                {user.photoURL && (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="size-6 shrink-0 rounded-full"
                  />
                )}
                <span className="truncate">Sign out</span>
              </button>
            )}
            {!loading && !user && configured && (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="text-link"
              >
                Sign in
              </button>
            )}
          </nav>
        </div>
      </div>
    </main>
  );
}
