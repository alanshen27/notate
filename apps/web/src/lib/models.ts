import { PHRASE, STEP_SECONDS, STEPS } from "@/components/landing/phrase-data";

/** `line` counts staff positions up from the middle line. */
export type Hit = { step: number; force: number; line: number };

type Entry = {
  name: string;
  blurb: string;
  available: boolean;
  /** Width of the disc, in dabs. */
  across: number;
  /** Leave out and one is made from the name. [step, force, line] */
  rhythm?: { steps: number; hits: [number, number, number][] };
};

/**
 * Every model the site shows. Add one here and it gets a disc, a beat and a
 * staff. Only Prelude has written anything: its hits come from its own phrase.
 * The other rhythms are placeholders drawn by hand.
 */
const ENTRIES: Entry[] = [
  {
    name: "Prelude",
    blurb: "Predicts the next note.",
    available: true,
    across: 11,
  },
  {
    name: "Chaconne",
    blurb: "Prelude, at a larger scale.",
    available: false,
    across: 15,
    // Three slow beats, leaning on the second.
    rhythm: { steps: 12, hits: [[0, 0.7, -3], [4, 1, 1], [8, 0.45, -1]] },
  },
  {
    name: "Canon",
    blurb: "Fills the gap in a passage.",
    available: false,
    across: 20,
    // One figure, then the same figure again as an echo.
    rhythm: {
      steps: 16,
      hits: [
        [0, 1, -2], [2, 0.75, 0], [4, 0.75, 2], [6, 0.9, 1],
        [8, 0.6, -4], [10, 0.4, -2], [12, 0.4, 0], [14, 0.5, -1],
      ],
    },
  },
  {
    name: "Sinfonia",
    blurb: "For more instruments than piano.",
    available: false,
    across: 27,
    // A full hit, then a swell back up to it.
    rhythm: {
      steps: 32,
      hits: [
        [0, 1, 3], [8, 0.6, -4], [16, 0.45, -3], [20, 0.5, -2],
        [24, 0.6, -1], [26, 0.68, 0], [28, 0.78, 1], [30, 0.88, 2],
      ],
    },
  },
];

const C_MAJOR = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const staffLine = (pitch: number) =>
  Math.floor(pitch / 12) * 7 + C_MAJOR[pitch % 12] - (5 * 7 + 6);

/** The top note at each moment of Prelude's phrase. */
function melody(): Hit[] {
  const top = new Map<number, (typeof PHRASE)[number]>();
  for (const n of PHRASE) {
    const held = top.get(n.step);
    if (!held || n.pitch > held.pitch) top.set(n.step, n);
  }
  return [...top.values()]
    .sort((a, b) => a.step - b.step)
    .map((n) => ({ step: n.step, force: n.velocity / 100, line: staffLine(n.pitch) }));
}

/** A steady but uneven bar, always the same for the same name. */
function made(name: string): { steps: number; hits: Hit[] } {
  let seed = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const next = () => (seed = (seed * 137 + 59) % 9973) / 9973;
  const hits: Hit[] = [{ step: 0, force: 1, line: Math.floor(next() * 5) - 2 }];
  for (let step = 2; step < 16; step += 2) {
    if (next() > 0.45) hits.push({ step, force: 0.45 + next() * 0.45, line: Math.floor(next() * 7) - 3 });
  }
  return { steps: 16, hits };
}

export const MODELS = ENTRIES.map((m) => {
  const own = m.available
    ? { steps: STEPS, hits: melody() }
    : m.rhythm
      ? {
          steps: m.rhythm.steps,
          hits: m.rhythm.hits.map(([step, force, line]) => ({ step, force, line })),
        }
      : made(m.name);
  return { ...m, ...own, loop: own.steps * STEP_SECONDS };
});

export type Model = (typeof MODELS)[number];

const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const count = (n: number) => WORDS[n] ?? String(n);
const ready = MODELS.filter((m) => m.available).length;

export const OUT_NOW = `${count(ready)} base model.`;
export const ON_THE_WAY = `${count(MODELS.length - ready)} in development.`;
