/** A dry brush for 2D canvases, and the colours it is loaded with. */

export const INK = "#16204a";

const RAMP: [number, number, number][] = [
  [20, 70, 84],
  [52, 112, 150],
  [96, 122, 204],
  [158, 140, 214],
  [222, 128, 178],
  [234, 122, 134],
];

/** Low notes are pond, high notes are blossom. */
export function pitchColor(pitch: number, low = 40, high = 84) {
  const t = Math.min(0.9999, Math.max(0, (pitch - low) / (high - low))) * (RAMP.length - 1);
  const i = Math.floor(t);
  const c = RAMP[i].map((v, k) => Math.round(v + (RAMP[i + 1][k] - v) * (t - i)));
  return `rgb(${c.join(" ")})`;
}

const rand = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** One stroke from left to right, centred on `y`. `done` is how much is painted. */
export function brush(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  thickness: number,
  color: string,
  seed: number,
  done = 1
) {
  if (done <= 0 || length <= 0) return;
  const hairs = Math.max(4, Math.min(16, Math.round(thickness / 1.9)));
  const tilt = (rand(seed) - 0.5) * thickness * 0.3;
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < hairs; i++) {
    const v = (i + 0.5) / hairs - 0.5;
    const r = rand(seed + i * 3.7);
    const round = Math.sqrt(1 - 4 * v * v);
    const from = x + thickness * (0.5 - 0.42 * round) + r * thickness * 0.14;
    const to = x + (length - thickness * (0.5 - 0.4 * round) - r * thickness * 0.5) * done;
    if (to <= from) continue;
    ctx.globalAlpha = alpha * (0.62 + 0.38 * rand(seed + i * 9.1));
    ctx.lineWidth = (thickness / hairs) * (1.25 + 0.7 * r);
    ctx.beginPath();
    ctx.moveTo(from, y + v * thickness - tilt / 2);
    ctx.quadraticCurveTo(
      (from + to) / 2,
      y + v * thickness * 1.05 + (rand(seed + 5) - 0.5) * thickness * 0.3,
      to,
      y + v * thickness * 0.92 + tilt / 2
    );
    ctx.stroke();
  }
  ctx.globalAlpha = alpha;
}
