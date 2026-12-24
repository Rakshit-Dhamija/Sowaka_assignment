"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Spade } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";
  const { user, loading, configured, signInWithGoogle } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace(redirect);
    }
  }, [loading, user, redirect, router]);

  const handleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
      router.replace(redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col items-center justify-center px-5">
      <div className="max-w-sm w-full rounded-3xl bg-slate-900 border border-slate-800 p-7 text-center space-y-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500 text-slate-950 mx-auto">
          <Spade className="w-8 h-8 fill-current" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-black">Sign in to Play Bluff</h1>
          <p className="text-sm text-slate-400">
            Google sign-in is required to create or join a game room.
          </p>
        </div>

        {!configured && (
          <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
            Firebase keys missing. Add them to <code>.env.local</code> first.
          </p>
        )}

        <button
          type="button"
          disabled={loading || signingIn || !configured}
          onClick={handleSignIn}
          className="w-full py-3.5 px-4 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-900 font-bold text-sm flex items-center justify-center gap-3 transition active:scale-[0.98]"
        >
          <span>{signingIn ? "Signing in..." : "Continue with Google"}</span>
        </button>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 rounded-xl p-2.5">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
          Loading...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
