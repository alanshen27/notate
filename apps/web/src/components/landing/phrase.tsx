"use client";

import { useEffect, useRef } from "react";
import { usePhrasePlayer } from "@/lib/use-phrase-player";
import { LOW, HIGH, PHRASE, SEED_STEPS, STEP_SECONDS, STEPS } from "./phrase-data";

const ROWS = HIGH - LOW + 1;

/** A piano roll of dots. Black is the sketch, white is what the model added. */
export function Phrase() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<() => void>(() => {});
  const { playing, error, toggle, startedRef } = usePhrasePlayer(() => drawRef.current());

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let writeFrom: number | null = null;
    let written = still ? STEPS : SEED_STEPS;

    const draw = () => {
      raf = 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const dx = w / STEPS;
      const dy = h / ROWS;
      const unit = Math.min(dx, dy);

      if (writeFrom !== null && written < STEPS) {
        written = SEED_STEPS + ((performance.now() - writeFrom) / 1600) * (STEPS - SEED_STEPS);
      }
      const head =
        startedRef.current === null
          ? -10
          : (performance.now() - startedRef.current) / 1000 / STEP_SECONDS;

      const dot = (x: number, y: number, r: number) => {
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      };
      ctx.fillStyle = "rgb(0 0 0 / 0.2)";
      ctx.beginPath();
      for (let c = 0; c < STEPS; c++) {
        const lift = Math.exp(-((c - head) ** 2) / 1.2);
        for (let r = 0; r < ROWS; r++) {
          dot((c + 0.5) * dx, (r + 0.5) * dy, unit * (0.09 + lift * 0.12));
        }
      }
      ctx.fill();

      for (const n of PHRASE) {
        ctx.fillStyle = n.seed ? "#000" : "#fff";
        ctx.beginPath();
        const y = (HIGH - n.pitch + 0.5) * dy;
        for (let i = 0; i < n.length; i++) {
          const c = n.step + i;
          if (c >= STEPS || (!n.seed && c > written)) break;
          const sounding = head >= n.step && head < n.step + n.length;
          const tail = 1 - (i / Math.max(1, n.length)) * 0.45;
          const swell = sounding ? 1.25 + 0.5 * Math.exp(-((c - head) ** 2) / 2) : 1;
          dot((c + 0.5) * dx, y, unit * 0.44 * tail * swell);
        }
        ctx.fill();
      }
      if (startedRef.current !== null || (writeFrom !== null && written < STEPS)) queue();
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    drawRef.current = queue;

    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || writeFrom !== null) return;
        writeFrom = performance.now() + 250;
        queue();
      },
      { threshold: 0.5 }
    );
    const sized = new ResizeObserver(queue);
    seen.observe(canvas);
    sized.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      sized.disconnect();
    };
  }, [startedRef]);

  return (
    <section className="bg-flare px-6 pt-10 pb-24 sm:px-10">
      <div className="mx-auto max-w-[1320px]">
        <h2 className="font-dot max-w-[18ch] text-[clamp(2.25rem,6vw,5.25rem)] leading-none text-white">
          Black is the prompt. White is the prediction.
        </h2>
        <canvas
          ref={canvasRef}
          className="mt-14 block h-[clamp(240px,42vw,520px)] w-full"
          role="img"
          aria-label="A piano roll: four written chords, then the notes Prelude predicted."
        />
        <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-5 text-white">
          <button type="button" onClick={toggle} className="pill pill-paper">
            {playing ? "Stop" : "Play the phrase"}
          </button>
          <p className="max-w-[46ch] text-lg">
            We wrote the first four chords. Prelude predicted the rest, one token at a time. The only
            edit was snapping it to the grid.
          </p>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-white">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
