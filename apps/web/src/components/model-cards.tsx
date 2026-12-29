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
    blurb: "The not-finished Chaconne. Play a few bars and it plays what comes next.",
    available: true,
    across: 11,
    low: 69,
    high: 127,
  },
  {
    name: "Chaconne",
    blurb: "Prelude, bigger. Still in the studio.",
    available: false,
    across: 15,
    low: 62,
    high: 68,
  },
  {
    name: "Canon",
    blurb: "Bigger again. Fills a gap in the middle of a phrase, not only the ending.",
    available: false,
    across: 20,
    low: 52,
    high: 61,
  },
  {
    name: "Sinfonia",
    blurb: "Bigger, and for more than piano.",
    available: false,
    across: 27,
    low: 0,
    high: 51,
  },
];

const PITCH = 9;
const REACH = 1.36;
const LOOP = STEPS * STEP_SECONDS;

const DISCS = MODELS.map((m) => {
  const R = m.across / 2;
  const span = Math.ceil(R * REACH);
  const dots: { x: number; y: number; d: number; r: number }[] = [];
  for (let j = -Math.ceil(span / 0.866); j <= Math.ceil(span / 0.866); j++) {
    for (let i = -span - 1; i <= span; i++) {
      const x = i + (j % 2 ? 0.5 : 0);
      const y = j * 0.866;
      const d = Math.hypot(x, y) / R;
      if (d > REACH) continue;
      const side = 0.72 + 0.28 * Math.min(1, Math.max(0, (x / R + 0.7) / 1.1));
      dots.push({ x, y, d, r: d > 1 ? 0 : 0.45 * Math.min(1, (1 - d) * 3 + 0.35) * side });
    }
  }
  const onsets = new Map<number, number>();
  for (const n of PHRASE) {
    if (n.pitch < m.low || n.pitch > m.high) continue;
    onsets.set(n.step, Math.max(onsets.get(n.step) ?? 0, n.velocity / 100));
  }
  return {
    dots,
    size: m.across * REACH * PITCH,
    hits: [...onsets].map(([step, force]) => ({ time: step * STEP_SECONDS, force })),
  };
});

/** `time` is seconds into the phrase, or null for a disc at rest. */
function drawDisc(canvas: HTMLCanvasElement, index: number, time: number | null, gain: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { dots, size, hits } = DISCS[index];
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
  const waves: { x: number; y: number; r: number; a: number }[] = [];
  ctx.fillStyle = available ? "#000" : "#d4d4d4";
  ctx.beginPath();
  for (const dot of dots) {
    let wave = 0;
    let kick = 0;
    for (const { age, force } of live) {
      const front = (dot.d - age * 1.25) * 6;
      wave += force * Math.exp(-front * front) * Math.exp(-age * 1.7);
      kick += force * Math.exp(-age * 6) * Math.max(0, 1 - dot.d);
    }
    const lift = Math.min(1, wave + kick * 0.7);
    // Outside the disc only the passing ring is visible.
    const r = dot.d > 1 ? 0.34 * lift : dot.r * (1 - 0.18 * gain * (1 - lift)) + 0.1 * lift;
    if (lift > 0.06) waves.push({ x: dot.x, y: dot.y, r, a: Math.min(1, lift * 1.15) });
    if (dot.d <= 1) {
      ctx.moveTo(dot.x + r, dot.y);
      ctx.arc(dot.x, dot.y, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.fillStyle = available ? "#e5261f" : "#000";
  for (const w of waves) {
    ctx.globalAlpha = w.a;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Black is out now, grey is on the way. Every disc pulses to Prelude's phrase. */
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
        className="mt-8 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.15fr_1.35fr]"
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
              <div className="flex items-end pt-8 pb-10 lg:h-80">
                {m.available ? (
                  <button
                    type="button"
                    onClick={toggle}
                    aria-label={playing ? "Stop Prelude" : "Play Prelude"}
                    className="relative cursor-pointer rounded-full transition-[scale] duration-150 outline-none hover:scale-108 focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-8 active:scale-95"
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
              <h3 className="font-dot text-4xl">{m.name}</h3>
              <p className="mt-2 max-w-[30ch] text-neutral-600">{m.blurb}</p>
              {m.available ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <button type="button" onClick={toggle} className="pill pill-sm pill-ink">
                    {playing ? "Stop" : "Play Prelude"}
                  </button>
                  <Link href={routes.playground} className="text-link">
                    Generate your own
                  </Link>
                </div>
              ) : (
                <p className="mt-4 text-neutral-500">Coming soon</p>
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
