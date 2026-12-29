import { STEP_SECONDS } from "@/components/landing/phrase-data";
import { MODELS, type Model } from "@/lib/models";

/** Where each mark sits in strokes.webp: left, top, width, height as fractions. */
const row = (k: number) => [0, k / 6, 1, 1 / 6] as const;
const spot = (c: number, r: number) => [c / 4, 0.5 + r / 4, 1 / 4, 1 / 4] as const;
const MARKS = {
  loaded: row(0),
  dry: row(1),
  knife: row(2),
  blot: spot(0, 0),
  slab: spot(1, 0),
  drops: spot(2, 0),
  curl: spot(3, 0),
  lump: spot(0, 1),
  sweep: spot(1, 1),
  dabs: spot(2, 1),
  splash: spot(3, 1),
};

type RGB = [number, number, number];
export type Stroke = {
  mark: readonly [number, number, number, number];
  /** Pixels, at most 16 points. */
  points: [number, number][];
  width: number;
  colours: [RGB, RGB];
  /** When it is painted, as fractions of its model's share of the scroll. */
  from: number;
  to: number;
  /** Lands whole instead of being drawn along its length. */
  drop: boolean;
  /** Seconds into the loop, and how hard. */
  hits: { time: number; force: number }[];
  loop: number;
  model: number;
};
export type Region = { x: number; y: number; width: number; height: number };

const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const PAINTS: [string, string, string][] = [
  ["#d9648a", "#f6c3cd", "#efb26a"],
  ["#1b2a5c", "#3f6a86", "#4d7a6a"],
  ["#7b86d8", "#c9bdf0", "#9cc0e4"],
  ["#c33d63", "#f2a58f", "#f3cf8a"],
  ["#5d8f52", "#c3cf74", "#1f5a52"],
  ["#7a3f9c", "#e39bd0", "#3a4fae"],
];
const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The staff, loosened: five long strands that cross and drift. */
export function strands(r: Region): Stroke[] {
  return [0, 1, 2, 3, 4].map((l) => ({
    mark: l % 2 ? MARKS.dry : MARKS.loaded,
    points: Array.from({ length: 14 }, (_, i) => {
      const t = i / 13;
      const spread = 0.035 + 0.075 * Math.sin(t * Math.PI * 1.25 + 0.4) ** 2;
      const drift = 0.13 * Math.sin(t * 4.6 + 0.7) + 0.05 * Math.sin(t * 11 + l * 1.3);
      return [r.x + r.width * (t * 1.12 - 0.06), r.y + r.height * (0.5 + drift + (l - 2) * spread)] as [
        number,
        number,
      ];
    }),
    width: Math.max(3, r.height * (0.011 + 0.006 * noise(l + 3))),
    colours: [hex("#16204a"), hex("#5a6aa8")],
    from: 0,
    to: 0.55 + l * 0.08,
    drop: false,
    hits: [],
    loop: 1,
    model: 0,
  }));
}

/** Four ways of painting a rhythm. Later models take turns with them. */
export function strokesOf(index: number, r: Region): Stroke[] {
  const model: Model = MODELS[index];
  const paint = PAINTS[index % PAINTS.length].map(hex) as [RGB, RGB, RGB];
  const { width: W, height: H } = r;
  const unit = Math.min(H, W * 0.55);
  const tall = W < H * 1.1;
  const seed = index * 37;
  const out: Stroke[] = [];
  const beat = (h: { step: number; force: number }) => ({ time: h.step * STEP_SECONDS, force: h.force });
  const add = (
    mark: Stroke["mark"],
    points: [number, number][],
    width: number,
    tone: 0 | 1 | 2,
    from: number,
    hits: { step: number; force: number }[],
    drop = false
  ) =>
    out.push({
      mark,
      points: points.map(([x, y]) => [r.x + x, r.y + y]),
      width,
      colours: tone === 2 ? [paint[2], paint[1]] : tone ? [paint[1], paint[0]] : [paint[0], paint[1]],
      from,
      to: Math.min(1, from + (drop ? 0.16 : 0.34)),
      drop,
      hits: hits.map(beat),
      loop: model.loop,
      model: index,
    });
  const dab = (mark: Stroke["mark"], x: number, y: number, size: number, turn: number, tone: 0 | 1 | 2, from: number, hits: { step: number; force: number }[]) => {
    const c = (Math.cos(turn) * size) / 2;
    const s = (Math.sin(turn) * size) / 2;
    add(mark, [[x - c, y - s], [x + c, y + s]], size, tone, from, hits, true);
  };
  const along = (step: number) => (step / model.steps) * W;
  const hits = model.hits;

  if (index % 4 === 0) {
    // One line that rises and falls with the melody, in a few breaths.
    const y = (line: number) => H * (0.42 - line * 0.052);
    const size = 6;
    for (let i = 0; i < hits.length - 1; i += size - 1) {
      const part = hits.slice(i, i + size);
      if (part.length < 2) break;
      const end = i + size >= hits.length ? 1.06 : 1;
      add(
        i % 2 ? MARKS.loaded : MARKS.knife,
        part.map((h) => [along(h.step) * end - W * 0.02, y(h.line)]),
        unit * (0.12 + 0.05 * noise(seed + i)),
        i % 2 ? 1 : 0,
        0.12 + (i / hits.length) * 0.5,
        part
      );
    }
    hits.forEach((h, i) => {
      if (h.force < 0.86 || i % 2) return;
      const mark = [MARKS.blot, MARKS.drops, MARKS.curl][i % 3];
      dab(mark, along(h.step), y(h.line) + unit * (noise(seed + i) - 0.5) * 0.5, unit * (0.14 + 0.16 * noise(i + 5)), noise(i) * 6, i % 4 ? 0 : 2, 0.2 + (h.step / model.steps) * 0.6, [h]);
    });
  } else if (index % 4 === 1) {
    // Heavy uprights, struck with a knife like bar lines.
    const repeats = tall ? 1 : 2;
    for (let k = 0; k < repeats; k++) {
      hits.forEach((h, i) => {
        const n = seed + i + k * 9;
        const x = ((k + (h.step + 1.6) / model.steps) / repeats) * W * 0.98;
        const long = unit * (0.2 + 0.66 * h.force * (0.65 + 0.5 * noise(n + 4)));
        const middle = H * (0.52 - h.line * 0.05 + (noise(n + 8) - 0.5) * 0.3);
        const top = Math.max(H * 0.05, Math.min(H * 0.97 - long, middle - long / 2));
        const lean = (noise(n) - 0.5) * unit * 0.42;
        add(MARKS.knife, [[x + lean, top], [x, top + long * 0.5], [x - lean * 0.6, top + long]], unit * (0.05 + 0.19 * h.force * noise(n + 2)), (i % 3) as 0 | 1 | 2, 0.08 + ((k * hits.length + i) / (repeats * hits.length)) * 0.55, [h]);
      });
    }
  } else if (index % 4 === 2) {
    // An arc, then the same arc again, further off.
    const half = Math.ceil(hits.length / 2);
    [hits.slice(0, half), hits.slice(half)].forEach((part, k) => {
      [0, 1, 2].forEach((j) => {
        const x = W * (0.1 + k * 0.46) + j * unit * 0.1;
        const w = W * (tall ? 0.42 : 0.34);
        const y = H * (0.2 + k * 0.2) + j * unit * 0.11;
        const h = H * 0.42;
        add(
          j === 1 ? MARKS.loaded : MARKS.dry,
          [[x, y + h], [x + w * 0.16, y + h * 0.42], [x + w * 0.45, y], [x + w * 0.78, y + h * 0.3], [x + w, y + h * 0.92]],
          unit * (k ? 0.075 : 0.115) * (1 - j * 0.15),
          j as 0 | 1 | 2,
          0.08 + k * 0.34 + j * 0.08,
          part
        );
      });
      dab(MARKS.dabs, W * (0.2 + k * 0.46), H * (0.78 - k * 0.5), unit * 0.24, k * 2, 1, 0.5 + k * 0.2, part.slice(0, 1));
    });
  } else {
    // One hit, then short strokes that gather into a mass.
    dab(MARKS.splash, W * 0.13, H * 0.36, unit * 0.56, 0.4, 0, 0.08, hits.slice(0, 1));
    const rest = hits.slice(1);
    rest.forEach((h, i) => {
      const t = (i + 0.5) / rest.length;
      const n = seed + i;
      const long = W * (0.1 + 0.16 * noise(n + 2));
      const x = W * (0.42 + 0.5 * t) - long / 2;
      const y = H * (0.88 - 0.66 * t + (noise(n + 3) - 0.5) * 0.14);
      const tip = unit * (noise(n + 6) - 0.65) * 0.34;
      add(i % 3 === 1 ? MARKS.dry : MARKS.loaded, [[x, y - tip * 0.6], [x + long * 0.5, y - unit * 0.05 * noise(n)], [x + long, y + tip]], unit * (0.05 + 0.17 * h.force * (0.3 + 0.7 * noise(n + 1))), (i % 3) as 0 | 1 | 2, 0.2 + t * 0.45, [h]);
    });
    dab(MARKS.drops, W * 0.9, H * 0.3, unit * 0.4, 1.2, 1, 0.75, hits.slice(-1));
    dab(MARKS.lump, W * 0.62, H * 0.86, unit * 0.2, 2.2, 2, 0.6, hits.slice(1, 2));
  }
  return out;
}
