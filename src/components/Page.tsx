"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

interface PageProps {
  title: string;
  intro?: React.ReactNode;
  children?: React.ReactNode;
}

/** Every screen that isn't the landing page, the lobby or the table. */
export function Page({ title, intro, children }: PageProps) {
  const router = useRouter();
  return (
    <main className="scene">
      <div className="mx-auto max-w-2xl px-5 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="icon-button -ml-3"
          aria-label="Back to the start"
        >
          <ChevronLeft className="size-6" strokeWidth={1.7} />
        </button>
        <h1 className="mt-6 font-display text-[clamp(2.5rem,8vw,4rem)] font-medium leading-[1.02]">
          {title}
        </h1>
        {intro && <p className="mt-3 max-w-[52ch] text-bone">{intro}</p>}
        <div className="mt-9">{children}</div>
      </div>
    </main>
  );
}

/** Something is on its way. */
export function Waiting({ children }: { children: React.ReactNode }) {
  return (
    <main className="scene grid place-items-center px-5">
      <p className="font-display text-2xl italic text-bone" role="status">
        {children}
      </p>
    </main>
  );
}
