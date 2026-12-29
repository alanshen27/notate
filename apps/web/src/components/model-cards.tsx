"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { PHRASE, STEP_SECONDS, STEPS } from "@/components/landing/phrase-data";
import { routes } from "@/lib/routes";
import { usePhrasePlayer } from "@/lib/use-phrase-player";

/** `low`..`high` is the register each disc follows: bigger disc, lower notes. */
const MODELS = [
  {
    name: "Prelude",
    blurb: "Our base model. Pretrained on one task: predict the next note.",
    available: true,
    across: 11,
    low: 69,
    high: 127,
  },
  {
    name: "Chaconne",
    blurb: "The same task as Prelude, at a larger scale.",
    available: false,
    across: 15,
    low: 62,
    high: 68,
  },
  {
    name: "Canon",
    blurb: "Reads both sides of a gap and writes the middle.",
    available: false,
    across: 20,
    low: 52,
    high: 61,
  },
  {
    name: "Sinfonia",
    blurb: "For more instruments than piano.",
    available: false,
    across: 27,
    low: 0,
    high: 51,
  },
];

const PITCH = 9;
const REACH = 1.36;
const LOOP = STEPS * STEP_SECONDS;

type Dab = { x: number; y: number; d: number; r: number; turn: number; color: string };

const PAINT = ["#14465a", "#34709a", "#6a7fcf", "#a08fd9", "#e58aa6"];
/** The same paint, thinned with white, for models that are not out yet. */
const THINNED = ["#c3d3dc", "#c9d8e6", "#d6dcf3", "#e4dff5", "#f8dfe6"];

const DISCS = MODELS.map((m) => {
  const R = m.across / 2;
  const palette = m.available ? PAINT : THINNED;
  const span = Math.ceil(R * REACH);
  const dabs: Dab[] = [];
  for (let j = -Math.ceil(span / 0.866); j <= Math.ceil(span / 0.866); j++) {
    for (let i = -span - 1; i <= span; i++) {
      const x = i + (j % 2 ? 0.5 : 0);
      const y = j * 0.866;
      const d = Math.hypot(x, y) / R;
      if (d > REACH) continue;
      const grain = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1;
      dabs.push({
        x: x + (grain - 0.5) * 0.7,
        y: y + (((grain * 7) % 1) - 0.5) * 0.7,
        d,
        r: d > 1 ? 0 : 0.62 * Math.min(1, (1 - d) * 3 + 0.4),
        turn: Math.atan2(y, x) + Math.PI / 2 + (grain - 0.5) * 0.9,
        color: palette[Math.max(0, Math.min(4, Math.floor((0.5 - y / R / 2.4 + (grain - 0.5) * 0.55) * 5)))],
      });
    }
  }
  const onsets = new Map<number, number>();
  for (const n of PHRASE) {
    if (n.pitch < m.low || n.pitch > m.high) continue;
    onsets.set(n.step, Math.max(onsets.get(n.step) ?? 0, n.velocity / 100));
  }
  return {
    dabs,
    size: m.across * REACH * PITCH,
    hits: [...onsets].map(([step, force]) => ({ time: step * STEP_SECONDS, force })),
  };
});

/** `time` is seconds into the phrase, or null for a disc at rest. */
function drawDisc(canvas: HTMLCanvasElement, index: number, time: number | null, gain: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { dabs, size, hits } = DISCS[index];
  const { available, across } = MODELS[index];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.round(size * dpr);
  if (canvas.width !== px) canvas.width = canvas.height = px;
  const unit = px / (across * REACH);
  ctx.setTransform(unit, 0, 0, unit, px / 2, px / 2);
  ctx.clearRect(-size, -size, size * 2, size * 2);

  const live = [];
  if (time !== null) {
    for (const h of hits) {
      const age = time - h.time;
      if (age >= 0 && age < 1.3) live.push({ age, force: h.force * gain });
    }
  }
  for (const dab of dabs) {
    let wave = 0;
    let kick = 0;
    for (const { age, force } of live) {
      const front = (dab.d - age * 1.25) * 6;
      wave += force * Math.exp(-front * front) * Math.exp(-age * 1.7);
      kick += force * Math.exp(-age * 6) * Math.max(0, 1 - dab.d);
    }
    const lift = Math.min(1, wave + kick * 0.7);
    // Outside the disc only the passing ring is visible.
    const r = dab.d > 1 ? 0.5 * lift : dab.r * (1 - 0.14 * gain * (1 - lift)) + 0.16 * lift;
    if (r < 0.04) continue;
    ctx.globalAlpha = dab.d > 1 ? lift : 0.9;
    ctx.fillStyle = dab.color;
    ctx.beginPath();
    ctx.ellipse(dab.x, dab.y, r * (1.35 + 0.7 * lift), r * 0.62, dab.turn, 0, Math.PI * 2);
    ctx.fill();
    if (lift > 0.1) {
      ctx.globalAlpha = lift * (available ? 0.85 : 0.6);
      ctx.fillStyle = available ? "#f6b7c4" : "#8f9ad6";
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Full colour is out now, thinned paint is on the way. Every disc pulses to Prelude's phrase. */
export function ModelCards() {
  const listRef = useRef<HTMLUListElement>(null);
  const wakeRef = useRef<() => void>(() => {});
  const { playing, error, toggle, startedRef } = usePhrasePlayer(() => wakeRef.current());

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const canvases = [...list.querySelectorAll("canvas")];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const origin = performance.now();
    let raf = 0;
    let visible = false;
    let gain = 0.45;

    const frame = (now: number) => {
      raf = 0;
      const started = startedRef.current;
      const sounding = started !== null;
      // Silent, the discs keep a quieter version of the same beat.
      gain += ((sounding ? 1 : 0.45) - gain) * 0.12;
      const time = sounding
        ? (now - started) / 1000
        : still.matches
          ? null
          : ((now - origin) / 1000) % LOOP;
      canvases.forEach((c, i) => drawDisc(c, i, time, still.matches ? gain * 0.5 : gain));
      if (visible && time !== null) wake();
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    wakeRef.current = wake;
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    seen.observe(list);
    still.addEventListener("change", wake);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      still.removeEventListener("change", wake);
    };
  }, [startedRef]);

  return (
    <>
      <p className="max-w-[52ch] text-lg text-neutral-600">
        Press Prelude to hear it. Every disc beats to the same phrase, and the bigger the disc, the
        lower the notes it follows.
      </p>
      <ul
        ref={listRef}
        className="mt-8 grid gap-x-8 gap-y-14 sm:grid-cols-2 min-[56rem]:grid-cols-[1fr_1fr_1.15fr_1.35fr]"
      >
        {MODELS.map((m, i) => {
          const disc = (
            <canvas
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-1/2 max-w-none -translate-1/2"
              style={{ width: DISCS[i].size, height: DISCS[i].size }}
            />
          );
          const box = { width: m.across * PITCH, height: m.across * PITCH };
          return (
            <li key={m.name} className="flex flex-col">
              <div className="flex items-end pt-8 pb-10 sm:h-80">
                {m.available ? (
                  <button
                    type="button"
                    onClick={toggle}
                    aria-label={playing ? "Stop Prelude" : "Play Prelude"}
                    className="relative cursor-pointer rounded-full transition-[scale] duration-150 outline-none hover:scale-108 focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-8 active:scale-95"
                    style={box}
                  >
                    {disc}
                  </button>
                ) : (
                  <div className="relative" style={box}>
                    {disc}
                  </div>
                )}
              </div>
              <h3 className="font-display text-4xl">{m.name}</h3>
              <p className="mt-2 max-w-[30ch] text-neutral-600">{m.blurb}</p>
              {m.available ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <button type="button" onClick={toggle} className="pill pill-sm pill-ink">
                    {playing ? "Stop" : "Play Prelude"}
                  </button>
                  <Link href={routes.playground} className="text-link">
                    Try it
                  </Link>
                </div>
              ) : (
                <p className="mt-4 text-neutral-500">In development</p>
              )}
              {m.available && error && (
                <p role="alert" className="mt-3 text-destructive">
                  {error}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
