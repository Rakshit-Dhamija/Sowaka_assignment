"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { Waiting } from "@/components/Page";
import { Wordmark } from "@/components/Wordmark";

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
    <main className="scene landing">
      <div className="landing-lamp" aria-hidden="true" />
      <div className="landing-table !top-[62%]" aria-hidden="true" />

      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="self-start pb-[.17em] text-6xl leading-[.8] tracking-[-.035em]"
          aria-label="Bluff, back to the start"
        >
          <Wordmark />
        </button>

        <div className="my-auto py-10">
          <h1 className="font-display text-[clamp(2.6rem,11vw,3.6rem)] font-medium leading-[1.02]">
            Take a seat
          </h1>
          <p className="mt-3 max-w-[40ch] text-bone">
            Sign in so the table knows who is lying. Only your Google name and
            picture are shown to the others.
          </p>

          <div className="mt-8 grid gap-3">
            {!configured && (
              <p className="notice">
                Sign-in is off until the Firebase keys are in{" "}
                <code>.env.local</code>.
              </p>
            )}
            {error && (
              <p className="notice notice-problem" role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={loading || signingIn || !configured}
              onClick={handleSignIn}
              className="plate plate-ivory min-h-14 w-full text-lg"
            >
              <GoogleIcon />
              {signingIn ? "Signing in" : "Continue with Google"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/demo")}
              className="plate plate-quiet w-full"
            >
              Try the tutorial first
            </button>
          </div>
        </div>

        <p className="text-center text-sm text-bone">
          Three to 64 players, live on every phone.
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Waiting>One moment</Waiting>}>
      <LoginContent />
    </Suspense>
  );
}
