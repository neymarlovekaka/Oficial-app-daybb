// Synthesized Web Audio sound effects for satisfying DAYBB interactions.
// Zero external audio files, lazy shared AudioContext, gracefully respects sound toggle.

let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  slideToFreq?: number
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideToFreq) {
    osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration APIs
  }
}

/** Crisp, joyful sparkling chime when completing a task, habit, or trail step. */
export function playCheckSound(enabled = true): void {
  if (!enabled) return;
  vibrate(14);
  const ctx = getCtx();
  if (!ctx) return;
  try {
    playTone(ctx, 523.25, 0, 0.14, 0.08, 'triangle', 587.33); // soft pop C5 -> D5
    playTone(ctx, 783.99, 0.065, 0.24, 0.075, 'sine'); // warm G5
    playTone(ctx, 1318.51, 0.11, 0.28, 0.032, 'sine'); // delicate E6 sparkle
  } catch {
    // Ignore blocked audio contexts
  }
}

/** Subtle muted descending tick when unchecking an item. */
export function playUncheckSound(enabled = true): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    playTone(ctx, 392.0, 0, 0.09, 0.04, 'sine', 311.13);
  } catch {
    // Ignore blocked audio contexts
  }
}

/** Celebratory ascending pastel arpeggio for focus completion, sleep log, or full daily trail. */
export function playMilestoneSound(enabled = true): void {
  if (!enabled) return;
  vibrate([18, 40, 28]);
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const notes = [
      { f: 523.25, t: 0, d: 0.22, v: 0.08 }, // C5
      { f: 659.25, t: 0.075, d: 0.24, v: 0.08 }, // E5
      { f: 783.99, t: 0.15, d: 0.26, v: 0.085 }, // G5
      { f: 1046.5, t: 0.23, d: 0.45, v: 0.09 }, // C6
      { f: 1567.98, t: 0.29, d: 0.42, v: 0.035 }, // G6 shimmer
    ];
    notes.forEach((n) => playTone(ctx, n.f, n.t, n.d, n.v, 'sine'));
  } catch {
    // Ignore blocked audio contexts
  }
}

/** Soft morning shimmer when rolling over to a fresh calendar day. */
export function playNewDaySound(enabled = true): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    playTone(ctx, 659.25, 0, 0.35, 0.055, 'sine');
    playTone(ctx, 987.77, 0.12, 0.48, 0.055, 'sine');
  } catch {
    // Ignore blocked audio contexts
  }
}
