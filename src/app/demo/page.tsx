"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, RotateCcw } from "lucide-react";
import { Card, DeclaredRank } from "@/types/game";
import { claimText, playLabel, rankName } from "@/components/art/CardArt";
import { CardHand } from "@/components/CardHand";
import { Results } from "@/components/table/Results";
import { Reveal, VERDICT_MS } from "@/components/table/Reveal";
import { Caption, RankPicker, Stage as Table } from "@/components/table/Stage";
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

export default function DemoPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("rank_pick");
  const [hand, setHand] = useState<Card[]>(INITIAL_HAND);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [declaredRank, setDeclaredRank] = useState<DeclaredRank | null>(null);
  const [targetRank, setTargetRank] = useState<DeclaredRank | null>(null);
  const [pile, setPile] = useState<Card[]>([]);
  const [lastPlayCards, setLastPlayCards] = useState<Card[]>([]);
  const [lastPlayBy, setLastPlayBy] = useState<string>("");

  /** You are starting a round, so the rank is yours to name. */
  const naming =
    stage === "rank_pick" ||
    stage === "select_honest" ||
    stage === "play_honest";

  const resetTutorial = () => {
    setStage("rank_pick");
    setHand(INITIAL_HAND);
    setSelectedIds([]);
    setDeclaredRank(null);
    setTargetRank(null);
    setPile([]);
    setLastPlayCards([]);
    setLastPlayBy("");
  };

  const toggleCard = (id: string) => {
    if (
      stage !== "select_honest" &&
      stage !== "play_honest" &&
      stage !== "bluff_select" &&
      stage !== "bluff_play"
    ) {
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
    if (!naming) return;
    playToggle();
    setDeclaredRank(rank);
    if (stage === "rank_pick") setStage("select_honest");
  };

  const handlePlay = () => {
    const rankToUse = targetRank ?? declaredRank;
    if (selectedIds.length === 0 || !rankToUse) return;
    playCardSlide();
    const played = hand.filter((c) => selectedIds.includes(c.id));
    const remaining = hand.filter((c) => !selectedIds.includes(c.id));

    setHand(remaining);
    setPile((p) => [...p, ...played]);
    setTargetRank(rankToUse);
    setSelectedIds([]);
    setLastPlayBy("You");
    setLastPlayCards(played);

    if (stage === "play_honest") {
      setStage("bot_maya_play");
      setTimeout(() => {
        setLastPlayBy("Maya");
        setLastPlayCards(MAYA_BLUFF.slice(0, 1));
        setPile((p) => [...p, MAYA_BLUFF[0]]);
        setStage("must_pass");
      }, 900);
      return;
    }

    if (stage === "bluff_play") {
      setStage("bot_maya_bluff");
      setTimeout(() => {
        setLastPlayBy("Maya");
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
      setLastPlayBy("Leo");
      setLastPlayCards([
        { id: "l_2_d", suit: "diamonds", rank: "2", deckIndex: 0 },
      ]);
      setPile((p) => [
        ...p,
        { id: "l_2_d", suit: "diamonds", rank: "2", deckIndex: 0 },
      ]);
      setStage("bluff_select");
    }, 900);
  };

  const handleCallBluff = () => {
    playBluffCall();
    if (stage === "call_lie") {
      setStage("reveal_lie");
      setTimeout(() => playLiar(), VERDICT_MS);
      return;
    }
    if (stage === "call_truth") {
      setStage("reveal_truth");
      setTimeout(() => playHonest(), VERDICT_MS);
    }
  };

  const handleAfterRevealLie = () => {
    setPile([]);
    setTargetRank("K");
    setLastPlayCards([]);
    setStage("bot_leo_honest");
    setTimeout(() => {
      setLastPlayBy("Leo");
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

  const rank = targetRank ?? declaredRank ?? "A";
  const held = hand.filter((c) => c.rank === rank);
  const ranks = rankName(rank, 2);
  const oneRank = `${rank === "A" || rank === "8" ? "an" : "a"} ${rankName(rank)}`;
  const claim = lastPlayCards.length > 0 && {
    by: lastPlayBy === "You" ? "You said" : `${lastPlayBy} says`,
    title: claimText(rank, lastPlayCards.length),
  };

  const words: Record<Stage, { title: string; by?: string; text: string }> = {
    rank_pick: {
      title: "Start with the truth",
      text: "You start, so you name the rank. You hold two Aces. Tap the A.",
    },
    select_honest: {
      title: `You say ${ranks}`,
      text:
        held.length > 1
          ? `Now tap one of your ${ranks}, or both.`
          : held.length === 1
            ? `Now tap your ${rankName(rank)}.`
            : "You hold none of those. Tap any card, and lie.",
    },
    play_honest: {
      title: "Put them down",
      text: "They go face down. The others only have your word.",
    },
    bot_maya_play: {
      title: "Maya is thinking",
      text: `Everyone after you adds ${ranks}, or passes.`,
      ...claim,
    },
    must_pass: {
      title: "",
      ...claim,
      text: "You never have to add more. This time, pass.",
    },
    bot_leo_play: {
      title: "",
      ...claim,
      text: "You passed. Leo is next.",
    },
    bluff_select: {
      title: "",
      ...claim,
      text: `Time to lie. Tap a card that is not ${oneRank}.`,
    },
    bluff_play: {
      title: "Now keep a straight face",
      text: `Play it as ${selectedIds.length > 1 ? ranks : oneRank}.`,
    },
    bot_maya_bluff: {
      title: "",
      ...claim,
      text: "Nobody called it. Maya is next.",
    },
    call_lie: {
      title: "",
      ...claim,
      text: "That does not sound right. Call the bluff.",
    },
    reveal_lie: { title: "", text: "" },
    bot_leo_honest: {
      title: "Leo starts",
      text: "A fresh pile, and a new rank.",
    },
    call_truth: {
      title: "",
      ...claim,
      text: "Call this one too, and see what being wrong costs.",
    },
    reveal_truth: { title: "", text: "" },
    done: { title: "", text: "" },
  };

  const canSelectCards =
    stage === "select_honest" ||
    stage === "play_honest" ||
    stage === "bluff_select" ||
    stage === "bluff_play";
  const canPlay = stage === "play_honest" || stage === "bluff_play";
  const canCall = stage === "call_lie" || stage === "call_truth";

  let hinted: Card[] = [];
  if (stage === "select_honest") hinted = held.length > 0 ? held : hand;
  if (stage === "bluff_select") hinted = hand.filter((c) => c.rank !== rank);

  return (
    <div className="game" data-felt="crimson">
      <header className="game-bar">
        <div className="game-bar-side">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="icon-button"
            title="Leave the tutorial"
            aria-label="Leave the tutorial"
          >
            <ChevronLeft className="size-6" strokeWidth={1.7} />
          </button>
        </div>
        <p className="game-bar-words numerals">
          Tutorial, step {progressMap[stage]} of 8
        </p>
        <div className="game-bar-side">
          <button
            type="button"
            onClick={resetTutorial}
            className="icon-button"
            title="Start again"
            aria-label="Start again"
          >
            <RotateCcw className="size-5" strokeWidth={1.7} />
          </button>
        </div>
      </header>

      <Table
        seats={[
          {
            id: "maya",
            name: "Maya",
            mask: "cat",
            active: stage === "bot_maya_play" || stage === "bot_maya_bluff",
          },
          {
            id: "leo",
            name: "Leo",
            mask: "lion",
            active: stage === "bot_leo_play" || stage === "bot_leo_honest",
          },
        ]}
        timeLeft={null}
        targetRank={pile.length > 0 ? targetRank : null}
        pileCount={pile.length}
        latest={Math.min(lastPlayCards.length, pile.length)}
        latestIsMine={lastPlayBy === "You"}
        dimmed={naming}
      >
        {naming && (
          <RankPicker
            hand={hand}
            named={declaredRank}
            hinted={stage === "rank_pick" ? "A" : undefined}
            onName={handlePickRank}
          />
        )}
        <Caption {...words[stage]} />
      </Table>

      <CardHand
        cards={hand}
        selectedIds={selectedIds}
        onToggleCard={toggleCard}
        disabled={!canSelectCards}
        hintedIds={hinted.map((c) => c.id)}
      />
      <div className="controls">
        {canCall && (
          <button
            type="button"
            onClick={handleCallBluff}
            className="plate plate-ivory"
            data-hint
          >
            Call bluff
          </button>
        )}
        {stage === "must_pass" && (
          <button
            type="button"
            onClick={handlePass}
            className="plate plate-quiet"
            data-hint
          >
            Pass
          </button>
        )}
        {canSelectCards && (
          <button
            type="button"
            disabled={!canPlay || selectedIds.length === 0}
            onClick={handlePlay}
            className="plate plate-crimson"
            data-hint={canPlay && selectedIds.length > 0}
          >
            {selectedIds.length > 0
              ? playLabel(rank, selectedIds.length)
              : "Pick cards"}
          </button>
        )}
      </div>

      {stage === "reveal_lie" && (
        <Reveal
          accused={{ name: "Maya", mask: "cat" }}
          challenger={{ name: "You", mask: "fox" }}
          declaredRank={rank}
          cards={lastPlayCards}
          wasLie
          remark="You saw right through it."
          outcome={
            <>
              Maya picks up <span className="numerals">{pile.length}</span>{" "}
              cards.
            </>
          }
        >
          <button
            type="button"
            onClick={handleAfterRevealLie}
            className="plate plate-ivory mt-5 min-w-44"
          >
            Go on
          </button>
        </Reveal>
      )}
      {stage === "reveal_truth" && (
        <Reveal
          accused={{ name: "Leo", mask: "lion" }}
          challenger={{ name: "You", mask: "fox" }}
          declaredRank={rank}
          cards={lastPlayCards}
          wasLie={false}
          remark="Leo had them all along."
          outcome={
            <>
              You pick up <span className="numerals">{pile.length}</span> cards.
            </>
          }
        >
          <button
            type="button"
            onClick={handleAfterRevealTruth}
            className="plate plate-ivory mt-5 min-w-44"
          >
            Go on
          </button>
        </Reveal>
      )}
      {stage === "done" && (
        <Results
          mask="fox"
          title="That is the game"
          text="Name a rank when you start. Follow it or pass when you do not. Tell the truth when it suits you, and watch what the others say they have."
        >
          <button
            type="button"
            onClick={resetTutorial}
            className="plate plate-quiet flex-1"
          >
            Once more
          </button>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="plate plate-crimson flex-[1.4]"
          >
            Play for real
          </button>
        </Results>
      )}
    </div>
  );
}
