"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Spade, Sparkles, Users, Zap } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.01v3.14C3.05 21.21 7.24 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.04c-.25-.74-.39-1.54-.39-2.36s.14-1.62.39-2.36V6.18H1.01C.37 7.45 0 8.88 0 10.36s.37 2.91 1.01 4.18l4.02-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.79 1.01 6.82l4.02 3.14C6.01 7.02 8.76 4.75 12 4.75z"
      />
    </svg>
  );
}

function safeRedirectPath(raw: string | null): string {
  if (!raw) return "/";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return "/";
  }
  if (
    /[\x00-\x1f\x7f\\]/.test(decoded) ||
    !decoded.startsWith("/") ||
    decoded.startsWith("//")
  ) {
    return "/";
  }
  return raw;
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = safeRedirectPath(searchParams.get("redirect"));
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
    <div className="min-h-[100dvh] felt-surface text-slate-50 flex flex-col items-center justify-center px-5 py-10 relative overflow-hidden">
      {/* Subtle Emerald Table Glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[520px] rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative z-10 max-w-sm w-full rounded-3xl bg-emerald-950/75 border gold-rim backdrop-blur p-7 text-center space-y-6 shadow-2xl">
        {/* Brand Header */}
        <div className="space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-700 text-slate-950 shadow-lg shadow-emerald-500/25 mx-auto">
            <Spade className="w-9 h-9 fill-current" />
          </div>
          <div className="space-y-1">
            <h1 className="text-3xl font-black tracking-tight">BLUFF</h1>
            <p className="text-sm text-slate-400">
              Fast, mobile-first multiplayer card game for office breaks.
            </p>
          </div>
        </div>

        {/* Highlight Chips */}
        <div className="grid grid-cols-3 gap-2 text-[10px] font-semibold text-slate-300">
          <div className="rounded-xl bg-slate-800/70 border border-slate-700/60 py-2 px-1 flex flex-col items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Live Sync</span>
          </div>
          <div className="rounded-xl bg-slate-800/70 border border-slate-700/60 py-2 px-1 flex flex-col items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Private Hand</span>
          </div>
          <div className="rounded-xl bg-slate-800/70 border border-slate-700/60 py-2 px-1 flex flex-col items-center gap-1">
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span>Up to 64</span>
          </div>
        </div>

        {!configured && (
          <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
            Firebase keys missing. Add them to <code>.env.local</code> first.
          </p>
        )}

        {/* Primary Action */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={loading || signingIn || !configured}
            onClick={handleSignIn}
            className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-900 font-bold text-sm flex items-center justify-center gap-3 transition active:scale-[0.98] shadow-lg"
          >
            <GoogleIcon />
            <span>{signingIn ? "Signing in..." : "Continue with Google"}</span>
          </button>

          <button
            type="button"
            onClick={() => router.push("/demo")}
            className="w-full py-3 px-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/15 text-amber-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Try Interactive Tutorial (No Login)
          </button>
        </div>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl p-2.5">
            {error}
          </p>
        )}

        <p className="text-[11px] text-slate-500">
          Your Google name &amp; avatar are only used to identify you at the table.
        </p>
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
