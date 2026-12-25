let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!sharedCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === "suspended") {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playNote(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = "triangle",
  volume = 0.08
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(
    volume,
    ctx.currentTime + startOffset + 0.015
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffset + duration
  );

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

/** Soft UI toggle / selector click */
export function playToggle(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  playNote(ctx, 680, 0, 0.05, "sine", 0.05);
}

/** Crisp card-tap click when selecting/deselecting a card */
export function playCardClick(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  playNote(ctx, 920, 0, 0.035, "triangle", 0.06);
  playNote(ctx, 420, 0.01, 0.04, "sine", 0.03);
}

/** Soft card-slide thump when placing cards face-down */
export function playCardSlide(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  playNote(ctx, 260, 0, 0.09, "triangle", 0.09);
  playNote(ctx, 180, 0.04, 0.09, "sine", 0.06);
}

/** Soft two-note downward slide on Pass */
export function playPass(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  playNote(ctx, 360, 0, 0.08, "sine", 0.06);
  playNote(ctx, 240, 0.07, 0.1, "sine", 0.05);
}

/** Upbeat ascending casino fanfare on Start Game */
export function playStartGame(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  [392, 523.25, 659.25, 783.99].forEach((f, i) => {
    playNote(ctx, f, i * 0.08, 0.22, "triangle", 0.08);
  });
}

/** Dramatic urgent stinger chord on CALL BLUFF! */
export function playBluffCall(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  playNote(ctx, 220, 0, 0.28, "sawtooth", 0.05);
  playNote(ctx, 311.13, 0, 0.28, "sawtooth", 0.05);
  playNote(ctx, 440, 0.04, 0.24, "triangle", 0.07);
}

/** Warm major chord chime when reveal is HONEST! */
export function playHonest(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  playNote(ctx, 523.25, 0, 0.35, "triangle", 0.08);
  playNote(ctx, 659.25, 0.06, 0.35, "triangle", 0.08);
  playNote(ctx, 783.99, 0.12, 0.45, "sine", 0.09);
}

/** Dramatic descending buzz when reveal is LIAR! */
export function playLiar(muted = false) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  playNote(ctx, 330, 0, 0.18, "sawtooth", 0.06);
  playNote(ctx, 260, 0.12, 0.2, "sawtooth", 0.06);
  playNote(ctx, 185, 0.24, 0.35, "sawtooth", 0.07);
}
