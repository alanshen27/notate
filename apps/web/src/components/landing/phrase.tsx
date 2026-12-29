"use client";

import { useEffect, useRef } from "react";
import { brush, INK, pitchColor } from "@/lib/brush";
import { usePhrasePlayer } from "@/lib/use-phrase-player";
import { LOW, HIGH, PHRASE, SEED_STEPS, STEP_SECONDS, STEPS } from "./phrase-data";

const ROWS = HIGH - LOW + 1;

/** A piano roll in paint. Ink is the prompt, colour is what the model added. */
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
    let written = still ? STEPS + 4 : SEED_STEPS;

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

      if (writeFrom !== null && written < STEPS + 4) {
        written = SEED_STEPS + ((performance.now() - writeFrom) / 2600) * (STEPS + 4 - SEED_STEPS);
      }
      const head =
        startedRef.current === null
          ? -10
          : (performance.now() - startedRef.current) / 1000 / STEP_SECONDS;

      const thick = Math.min(30, Math.max(8, dy * 1.45));
      for (const n of PHRASE) {
        const done = n.seed ? 1 : Math.min(1, Math.max(0, (written - n.step) / 4));
        const sounding = head >= n.step && head < n.step + n.length;
        const size = thick * (sounding ? 1 + 0.5 * Math.exp(-(head - n.step) * 0.5) : 1);
        brush(
          ctx,
          n.step * dx,
          (HIGH - n.pitch + 0.5) * dy,
          Math.max(n.length * dx - 3, size),
          size,
          n.seed ? INK : pitchColor(n.pitch),
          n.pitch * 3.1 + n.step * 1.7,
          done
        );
      }
      if (startedRef.current !== null || (writeFrom !== null && written < STEPS + 4)) queue();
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
    <section className="px-6 chapter sm:px-10">
      <div className="mx-auto max-w-[1320px]">
        <h2 className="section-title max-w-[20ch]">
          The ink is ours. <br />The colour is Prelude.
        </h2>
        <canvas
          ref={canvasRef}
          className="mt-14 block h-[clamp(240px,42vw,520px)] w-full"
          role="img"
          aria-label="A piano roll: four written chords, then the notes Prelude predicted."
        />
        <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-5">
          <button type="button" onClick={toggle} className="pill pill-ink">
            {playing ? "Stop" : "Play the phrase"}
          </button>
          <p className="max-w-[46ch] text-lg text-neutral-700">
            We wrote the first four chords. Prelude predicted the rest, one token at a time. The only
            edit was snapping it to the grid.
          </p>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-destructive">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
