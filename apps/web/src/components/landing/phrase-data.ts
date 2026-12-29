/**
 * Seed: four chords and a melody, written by hand.
 * Continuation: prelude.pt via /api/continue (temperature 0.9, torch seed 1),
 * snapped to sixteenths at 100 bpm. Not edited otherwise.
 */
type PhraseNote = {
  pitch: number;
  step: number;
  length: number;
  velocity: number;
  seed: boolean;
};

export const STEP_SECONDS = 0.15;
export const SEED_STEPS = 32;
export const STEPS = 64;

// [pitch, step, length, velocity]
type Row = [number, number, number, number];

const SKETCH: Row[] = [
  [48, 0, 8, 72],
  [55, 0, 8, 64],
  [64, 0, 8, 64],
  [67, 0, 4, 92],
  [72, 4, 3, 96],
  [71, 7, 1, 84],
  [43, 8, 8, 72],
  [50, 8, 8, 64],
  [59, 8, 8, 64],
  [67, 8, 4, 92],
  [74, 12, 4, 98],
  [45, 16, 8, 72],
  [52, 16, 8, 64],
  [60, 16, 8, 64],
  [76, 16, 4, 98],
  [74, 20, 2, 88],
  [72, 22, 2, 88],
  [41, 24, 8, 72],
  [48, 24, 8, 64],
  [57, 24, 8, 64],
  [69, 24, 4, 90],
  [72, 28, 4, 94],
];

const CONTINUATION: Row[] = [
  [43, 0, 8, 76],
  [50, 0, 8, 68],
  [59, 0, 8, 68],
  [71, 0, 3, 92],
  [69, 3, 4, 92],
  [72, 6, 2, 92],
  [43, 8, 8, 76],
  [50, 8, 8, 68],
  [71, 8, 3, 92],
  [67, 12, 3, 92],
  [48, 16, 6, 76],
  [55, 16, 6, 68],
  [64, 16, 6, 76],
  [67, 16, 6, 68],
  [72, 16, 4, 100],
  [72, 20, 1, 100],
  [43, 24, 6, 84],
  [50, 24, 7, 68],
  [59, 24, 7, 60],
  [67, 24, 4, 100],
  [74, 28, 3, 100],
];

const toNote = ([pitch, step, length, velocity]: Row, seed: boolean): PhraseNote => ({
  pitch,
  step: seed ? step : step + SEED_STEPS,
  length,
  velocity,
  seed,
});

export const PHRASE = [
  ...SKETCH.map((row) => toNote(row, true)),
  ...CONTINUATION.map((row) => toNote(row, false)),
];
export const LOW = Math.min(...PHRASE.map((n) => n.pitch)) - 1;
export const HIGH = Math.max(...PHRASE.map((n) => n.pitch)) + 1;
