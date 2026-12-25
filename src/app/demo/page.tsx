"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Card, DeclaredRank, STANDARD_RANKS } from "@/types/game";
import { PlayingCard } from "@/components/PlayingCard";
import { CardHand } from "@/components/CardHand";
import {
  playBluffCall,
  playCardClick,
  playCardSlide,
  playHonest,
  playLiar,
  playPass,
  playToggle,
} from "@/lib/sounds";

type Stage =
  | "rank_pick"
  | "select_honest"
  | "play_honest"
  | "bot_maya_play"
  | "must_pass"
  | "bot_leo_play"
  | "bluff_select"
  | "bluff_play"
  | "bot_maya_bluff"
  | "call_lie"
  | "reveal_lie"
  | "bot_leo_honest"
  | "call_truth"
  | "reveal_truth"
  | "done";

const INITIAL_HAND: Card[] = [
  { id: "d_a_spades", suit: "spades", rank: "A", deckIndex: 0 },
  { id: "d_a_hearts", suit: "hearts", rank: "A", deckIndex: 0 },
  { id: "d_7_clubs", suit: "clubs", rank: "7", deckIndex: 0 },
  { id: "d_k_diamonds", suit: "diamonds", rank: "K", deckIndex: 0 },
  { id: "d_q_hearts", suit: "hearts", rank: "Q", deckIndex: 0 },
];

const MAYA_BLUFF: Card[] = [
  { id: "m_3_c", suit: "clubs", rank: "3", deckIndex: 0 },
  { id: "m_9_s", suit: "spades", rank: "9", deckIndex: 0 },
];

const LEO_HONEST: Card[] = [
  { id: "l_k_s", suit: "spades", rank: "K", deckIndex: 0 },
  { id: "l_k_c", suit: "clubs", rank: "K", deckIndex: 0 },
];

function CoachBubble({ text }: { text: string }) {
  return (
    <div className="relative z-30 mx-auto max-w-xs rounded-xl bg-amber-400 text-slate-950 px-3 py-2 text-[11px] font-bold shadow-lg shadow-amber-400/25 text-center animate-bounce">
      {text}
      <div className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 w-3 h-3 bg-amber-400 rotate-45" />
    </div>
  );
}

export default function DemoPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("rank_pick");
  const [hand, setHand] = useState<Card[]>(INITIAL_HAND);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [declaredRank, setDeclaredRank] = useState<DeclaredRank>("A");
  const [targetRank, setTargetRank] = useState<DeclaredRank | null>(null);
  const [pile, setPile] = useState<Card[]>([]);
  const [lastPlayCards, setLastPlayCards] = useState<Card[]>([]);
  const [lastPlayBy, setLastPlayBy] = useState<string>("");

  const resetTutorial = () => {
    setStage("rank_pick");
    setHand(INITIAL_HAND);
    setSelectedIds([]);
    setDeclaredRank("A");
    setTargetRank(null);
    setPile([]);
    setLastPlayCards([]);
    setLastPlayBy("");
  };

  const toggleCard = (id: string) => {
    if (stage !== "select_honest" && stage !== "play_honest" && stage !== "bluff_select" && stage !== "bluff_play") {
      return;
    }
    playCardClick();
    setSelectedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 4
        ? [...prev, id]
        : prev;
      if (stage === "select_honest" && next.length > 0) setStage("play_honest");
      if (stage === "bluff_select" && next.length > 0) setStage("bluff_play");
      return next;
    });
  };

  const handlePickRank = (rank: DeclaredRank) => {
    if (stage !== "rank_pick") return;
    playToggle();
    setDeclaredRank(rank);
    setStage("select_honest");
  };

  const handlePlay = () => {
    if (selectedIds.length === 0) return;
    playCardSlide();
    const played = hand.filter((c) => selectedIds.includes(c.id));
    const remaining = hand.filter((c) => !selectedIds.includes(c.id));
    const rankToUse = targetRank ?? declaredRank;

    setHand(remaining);
    setPile((p) => [...p, ...played]);
    setTargetRank(rankToUse);
    setSelectedIds([]);

    if (stage === "play_honest") {
      setStage("bot_maya_play");
      setTimeout(() => {
        setLastPlayBy("Bot Maya");
        setLastPlayCards(MAYA_BLUFF.slice(0, 1));
        setPile((p) => [...p, MAYA_BLUFF[0]]);
        setStage("must_pass");
      }, 900);
      return;
    }

    if (stage === "bluff_play") {
      setStage("bot_maya_bluff");
      setTimeout(() => {
        setLastPlayBy("Bot Maya");
        setLastPlayCards(MAYA_BLUFF);
        setPile((p) => [...p, ...MAYA_BLUFF]);
        setStage("call_lie");
      }, 900);
    }
  };

  const handlePass = () => {
    if (stage !== "must_pass") return;
    playPass();
    setStage("bot_leo_play");
    setTimeout(() => {
      setLastPlayBy("Bot Leo");
      setLastPlayCards([{ id: "l_2_d", suit: "diamonds", rank: "2", deckIndex: 0 }]);
      setPile((p) => [...p, { id: "l_2_d", suit: "diamonds", rank: "2", deckIndex: 0 }]);
      setStage("bluff_select");
    }, 900);
  };

  const handleCallBluff = () => {
    playBluffCall();
    if (stage === "call_lie") {
      setStage("reveal_lie");
      setTimeout(() => playLiar(), 180);
      return;
    }
    if (stage === "call_truth") {
      setStage("reveal_truth");
      setTimeout(() => playHonest(), 180);
    }
  };

  const handleAfterRevealLie = () => {
    setPile([]);
    setTargetRank("K");
    setLastPlayCards([]);
    setStage("bot_leo_honest");
    setTimeout(() => {
      setLastPlayBy("Bot Leo");
      setLastPlayCards(LEO_HONEST);
      setPile(LEO_HONEST);
      setStage("call_truth");
    }, 900);
  };

  const handleAfterRevealTruth = () => {
    setHand((prev) => [...prev, ...pile]);
    setPile([]);
    setTargetRank(null);
    setLastPlayCards([]);
    setStage("done");
  };

  const progressMap: Record<Stage, number> = {
    rank_pick: 1,
    select_honest: 2,
    play_honest: 3,
    bot_maya_play: 4,
    must_pass: 4,
    bot_leo_play: 5,
    bluff_select: 5,
    bluff_play: 5,
    bot_maya_bluff: 6,
    call_lie: 6,
    reveal_lie: 6,
    bot_leo_honest: 7,
    call_truth: 7,
    reveal_truth: 7,
    done: 8,
  };

  const bannerText: Record<Stage, string> = {
    rank_pick: "Round 1 (Honest Play): Pick a Rank below (try A) to declare for this pile.",
    select_honest: "Now select 1 or 2 cards from your hand to play.",
    play_honest: `Tap Play to place your cards face-down claiming ${declaredRank}.`,
    bot_maya_play: "Bot Maya is playing a card onto your pile...",
    must_pass: "Round 2 (Skip/Pass): Don't want to play or bluff? Tap Pass to skip safely.",
    bot_leo_play: "Bot Leo takes his turn...",
    bluff_select: `Round 3 (Bluff!): Select ANY card from your hand, even if it is not ${targetRank}.`,
    bluff_play: `Tap Play to bluff that your card matches ${targetRank}!`,
    bot_maya_bluff: "Bot Maya plays 2 cards face-down...",
    call_lie: `Round 4 (Catch a Lie): Bot Maya claims 2x ${targetRank}. Tap CALL BLUFF!`,
    reveal_lie: "Lie caught! Bot Maya played 3 and 9, so she picks up the entire pile!",
    bot_leo_honest: "Round 5 (False Call Penalty): Fresh pile! Bot Leo plays 2x K...",
    call_truth: "Bot Leo claims 2x K. Try tapping CALL BLUFF! to see what happens when you are wrong.",
    reveal_truth: "Wrong call! Bot Leo was telling the truth, so YOU pick up the pile!",
    done: "Tutorial complete! You mastered honest plays, passing, bluffing, and challenges!",
  };

  const canSelectCards =
    stage === "select_honest" ||
    stage === "play_honest" ||
    stage === "bluff_select" ||
    stage === "bluff_play";

  return (
    <div className="min-h-[100dvh] felt-surface text-slate-50 flex flex-col justify-between">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-emerald-950/85 backdrop-blur border-b border-amber-300/20">
        <div className="max-w-md mx-auto px-4 py-2.5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" /> Home
          </button>
          <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Interactive Tutorial
          </span>
          <button
            type="button"
            onClick={resetTutorial}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-md w-full mx-auto px-4 py-3 flex flex-col items-center justify-between gap-3">
        {/* Step Progress Banner */}
        <div className="w-full rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-3 text-xs text-amber-100 leading-relaxed text-center">
          {bannerText[stage]}
        </div>

        {/* Status Strip */}
        <div className="w-full grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-900 border border-slate-800 py-2">
            <p className="text-[10px] uppercase text-slate-400">Target</p>
            <p className="text-lg font-black text-amber-400">
              {targetRank ?? "ANY"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-900 border border-slate-800 py-2">
            <p className="text-[10px] uppercase text-slate-400">Pile</p>
            <p className="text-lg font-black text-emerald-400">{pile.length}</p>
          </div>
          <div className="rounded-xl bg-slate-900 border border-slate-800 py-2">
            <p className="text-[10px] uppercase text-slate-400">Step</p>
            <p className="text-lg font-black text-sky-400">
              {progressMap[stage]}/8
            </p>
          </div>
        </div>

        {/* Center Oval Poker Table with Bot Maya & Bot Leo Seated Around It */}
        <div className="relative w-full flex-1 min-h-[220px] flex items-center justify-center py-5 px-4">
          {/* Bot Maya (Left Seat) */}
          <div className="absolute left-2 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-0.5">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-xs border-2 bg-slate-950/90 shadow-lg ${
                stage === "bot_maya_play" || stage === "bot_maya_bluff" || stage === "call_lie"
                  ? "border-emerald-400 ring-2 ring-emerald-400 scale-110"
                  : "border-white/25"
              }`}
            >
              M
            </div>
            <span className="text-[10px] font-bold text-slate-100">Maya</span>
          </div>

          {/* Bot Leo (Right Seat) */}
          <div className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-0.5">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-xs border-2 bg-slate-950/90 shadow-lg ${
                stage === "bot_leo_play" || stage === "bot_leo_honest" || stage === "call_truth"
                  ? "border-emerald-400 ring-2 ring-emerald-400 scale-110"
                  : "border-white/25"
              }`}
            >
              L
            </div>
            <span className="text-[10px] font-bold text-slate-100">Leo</span>
          </div>

          <div className="w-full h-full min-h-[180px] rounded-[999px] border-[6px] border-stone-900 ring-2 ring-amber-300/40 bg-[radial-gradient(ellipse_at_center,_#10b98138_0%,_#064e3b_55%,_#022c22_100%)] shadow-[0_18px_45px_rgba(0,0,0,0.65)] p-5 flex flex-col items-center justify-center gap-3 text-center">
          {(stage === "rank_pick" ||
            stage === "select_honest" ||
            stage === "play_honest" ||
            stage === "bluff_select" ||
            stage === "bluff_play") && (
            <div className="w-16 h-24 rounded-xl border-2 border-dashed border-emerald-500/40 flex items-center justify-center text-[10px] text-emerald-300/70">
              {pile.length > 0 ? `${pile.length} cards` : "Empty"}
            </div>
          )}

          {(stage === "bot_maya_play" ||
            stage === "bot_leo_play" ||
            stage === "bot_maya_bluff" ||
            stage === "bot_leo_honest") && (
            <p className="text-sm font-bold text-sky-300 animate-pulse">
              Opponent is playing face-down...
            </p>
          )}

          {stage === "must_pass" && (
            <div className="space-y-2">
              <p className="text-sm text-slate-200">
                <strong>Bot Maya</strong> played 1x{" "}
                <strong className="text-amber-400">{targetRank}</strong>
              </p>
              <PlayingCard faceDown size="sm" className="mx-auto" />
            </div>
          )}

          {(stage === "call_lie" || stage === "call_truth") && (
            <div className="w-full space-y-3">
              <p className="text-sm text-slate-200">
                <strong>{lastPlayBy}</strong> played{" "}
                <strong className="text-amber-400">
                  {lastPlayCards.length}x {targetRank}
                </strong>
              </p>
              <div className="flex justify-center gap-2">
                {lastPlayCards.map((c) => (
                  <PlayingCard key={c.id} faceDown size="sm" />
                ))}
              </div>
              <CoachBubble text="Tap CALL BLUFF! to flip the cards!" />
              <button
                type="button"
                onClick={handleCallBluff}
                className="w-full py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-95 transition text-white font-black text-lg flex items-center justify-center gap-2 ring-4 ring-amber-400/60"
              >
                <AlertTriangle className="w-5 h-5" />
                CALL BLUFF!
              </button>
            </div>
          )}

          {stage === "reveal_lie" && (
            <div className="space-y-3">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-black uppercase bg-rose-500 text-white">
                BLUFF CAUGHT!
              </span>
              <div className="flex justify-center gap-2">
                {lastPlayCards.map((c) => (
                  <PlayingCard key={c.id} card={c} size="md" />
                ))}
              </div>
              <p className="text-xs text-amber-200">
                Bot Maya takes the pile! Next, let&apos;s see what happens when
                you call Bluff on an honest player.
              </p>
              <button
                type="button"
                onClick={handleAfterRevealLie}
                className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
              >
                Next Round
              </button>
            </div>
          )}

          {stage === "reveal_truth" && (
            <div className="space-y-3">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-black uppercase bg-emerald-500 text-slate-950">
                TRUTH!
              </span>
              <div className="flex justify-center gap-2">
                {lastPlayCards.map((c) => (
                  <PlayingCard key={c.id} card={c} size="md" />
                ))}
              </div>
              <p className="text-xs text-amber-200">
                Bot Leo really had 2 Kings! So YOU pick up the pile.
              </p>
              <button
                type="button"
                onClick={handleAfterRevealTruth}
                className="px-5 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
              >
                Finish Tutorial
              </button>
            </div>
          )}

          {stage === "done" && (
            <div className="space-y-3">
              <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
              <h2 className="text-xl font-black text-emerald-400">
                You mastered Bluff!
              </h2>
              <p className="text-xs text-slate-300">
                You learned honest plays, passing, bluffing, catching lies, and
                false-call penalties.
              </p>
              <div className="flex gap-2 justify-center pt-1">
                <button
                  type="button"
                  onClick={resetTutorial}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold"
                >
                  Replay Tutorial
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/")}
                  className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold"
                >
                  Play for Real
                </button>
              </div>
            </div>
          )}
        </div>
        </div>
      </main>

      {/* Bottom Hand & Controls */}
      {stage !== "done" && (
        <footer className="shrink-0 bg-emerald-950/85 backdrop-blur border-t border-amber-300/20 pb-14 sm:pb-4 pt-2">
          <div className="max-w-md mx-auto">
            {stage === "rank_pick" && (
              <div className="px-4 pb-2 space-y-2">
                <CoachBubble text="1. Tap a Rank to declare!" />
                <div className="grid grid-cols-7 gap-1.5">
                  {STANDARD_RANKS.map((rank) => (
                    <button
                      key={rank}
                      type="button"
                      onClick={() => handlePickRank(rank)}
                      className={`h-8 rounded-lg text-xs font-bold border transition ${
                        declaredRank === rank
                          ? "bg-amber-400 text-slate-950 border-amber-400"
                          : "bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      {rank}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(stage === "select_honest" || stage === "bluff_select") && (
              <div className="px-4 pb-1">
                <CoachBubble
                  text={
                    stage === "select_honest"
                      ? "2. Tap 1 or 2 cards in your hand!"
                      : "Pick ANY card to bluff with!"
                  }
                />
              </div>
            )}

            <CardHand
              cards={hand}
              selectedIds={selectedIds}
              onToggleCard={toggleCard}
              disabled={!canSelectCards}
            />

            <div className="px-4 pt-2 space-y-2">
              {(stage === "play_honest" || stage === "bluff_play") &&
                selectedIds.length > 0 && (
                  <CoachBubble
                    text={
                      stage === "play_honest"
                        ? "Tap Play to place your cards face-down!"
                        : `Tap Play to bluff ${targetRank}!`
                    }
                  />
                )}
              <div className="flex gap-2">
                {targetRank && (
                  <div className="relative">
                    {stage === "must_pass" && (
                      <div className="absolute bottom-full left-0 mb-2.5 w-44 z-30">
                        <div className="relative rounded-xl bg-amber-400 text-slate-950 px-3 py-2 text-[11px] font-bold shadow-lg shadow-amber-400/25 text-center animate-bounce">
                          Tap Pass to skip!
                          <div className="absolute left-7 -bottom-1.5 w-3 h-3 bg-amber-400 rotate-45" />
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={stage !== "must_pass"}
                      onClick={handlePass}
                      className={`h-full px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-1 transition ${
                        stage === "must_pass"
                          ? "bg-sky-500 text-slate-950 ring-2 ring-amber-400"
                          : "bg-slate-800 text-slate-500 opacity-40"
                      }`}
                    >
                      <SkipForward className="w-4 h-4" />
                      Pass
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  disabled={
                    (stage !== "play_honest" && stage !== "bluff_play") ||
                    selectedIds.length === 0
                  }
                  onClick={handlePlay}
                  className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-sm flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {selectedIds.length > 0
                    ? `Play ${selectedIds.length}x ${targetRank ?? declaredRank}`
                    : "Follow the Step Above"}
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
