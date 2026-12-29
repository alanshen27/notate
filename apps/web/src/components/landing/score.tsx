"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { MODELS, ON_THE_WAY, OUT_NOW } from "@/lib/models";
import { routes } from "@/lib/routes";
import { usePhrasePlayer } from "@/lib/use-phrase-player";
import { clamp, smooth } from "@/lib/use-scroll-scene";
import { makePainter } from "./score-painter";
import { strands, strokesOf, type Stroke } from "./score-strokes";

/** How hard a stroke is sounding, `time` seconds in. */
function sounding(s: Stroke, time: number) {
  let hit = 0;
  for (const h of s.hits) {
    const age = (((time - h.time) % s.loop) + s.loop) % s.loop;
    if (age < 1.4) hit = Math.max(hit, h.force * Math.exp(-age * 4));
  }
  return hit;
}

/** An abstract score. Scrolling paints it, a layer per model, each in its own beat. */
export function Score() {
  const trackRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const namesRef = useRef<HTMLUListElement>(null);
  const { playing, error, toggle, startedRef } = usePhrasePlayer();

  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    const pane = paneRef.current;
    const names = namesRef.current;
    if (!track || !canvas || !pane || !names) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) track.dataset.still = "";
    let raf = 0;
    let visible = false;
    let eased = -1;
    let strokes: Stroke[] = [];
    let staff: Stroke[] = [];
    const origin = performance.now();
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const painter = makePainter(canvas, wake);

    const layout = () => {
      const region = {
        x: 0,
        y: pane.offsetTop,
        width: canvas.clientWidth,
        height: pane.clientHeight,
      };
      staff = strands(region);
      strokes = MODELS.flatMap((_, i) => strokesOf(i, region));
      wake();
    };
    function frame(now: number) {
      raf = 0;
      const rect = track!.getBoundingClientRect();
      // Painting starts a little before the section pins, so it never pins empty.
      const lead = window.innerHeight * 0.5;
      const raw = still
        ? 1
        : clamp((lead - rect.top) / Math.max(1, rect.height - window.innerHeight * 1.25 + lead));
      eased = eased < 0 ? raw : eased + (raw - eased) * 0.16;
      if (Math.abs(raw - eased) < 0.0003) eased = raw;
      const share = (i: number) => clamp(eased * MODELS.length - i);
      [...names!.children].forEach((li, i) => {
        (li as HTMLElement).style.opacity = String(0.2 + 0.8 * smooth(0, 0.3, share(i)));
      });
      if (painter) {
        const started = startedRef.current;
        const time = (now - origin) / 1000;
        painter.clear();
        const stir = strokes.reduce(
          (most, s) => (share(s.model) > 0.5 && !still ? Math.max(most, sounding(s, time)) : most),
          0
        );
        staff.forEach((s, i) => painter.stroke(s, i, share(0), stir * 0.5, time));
        strokes.forEach((s, i) => {
          const own = MODELS[s.model].available && started !== null;
          const at = own ? (now - started) / 1000 : time;
          const hit = still && !own ? 0 : sounding(s, at) * (own ? 1 : 0.7);
          painter.stroke(s, i + 9, share(s.model), hit, time);
        });
      }
      if (visible && (!still || startedRef.current !== null)) wake();
    }
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    const sized = new ResizeObserver(layout);
    seen.observe(track);
    sized.observe(pane);
    sized.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      painter?.dispose();
      seen.disconnect();
      sized.disconnect();
    };
  }, [startedRef, playing]);

  return (
    <section
      ref={trackRef}
      id="models"
      className="score"
      style={{ height: `${120 + MODELS.length * 60}svh` }}
    >
      <div className="score-stage">
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 size-full"
          role="img"
          aria-label="An abstract painting that builds as you scroll, one layer of brushstrokes per model."
        />
        <div className="relative mx-auto w-full max-w-[1400px] px-6 sm:px-10">
          <h2 className="section-title score-title">
            {OUT_NOW} <span className="inline-block">{ON_THE_WAY}</span>
          </h2>
        </div>
        <div ref={paneRef} className="min-h-0 flex-1" />
        <div className="relative mx-auto w-full max-w-[1400px] px-6 pt-3 pb-8 sm:px-10">
          <ul ref={namesRef} className="score-names">
            {MODELS.map((m) => (
              <li key={m.name}>
                <div className="flex h-10 items-center gap-3">
                  <h3 className="font-display text-3xl">{m.name}</h3>
                  {m.available && (
                    <button type="button" onClick={toggle} className="pill pill-sm pill-ink">
                      {playing ? "Stop" : "Play"}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-neutral-600">
                  {m.available ? m.blurb : "In development"}
                </p>
                {m.available && error && (
                  <p role="alert" className="mt-1 text-destructive">
                    {error}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <Link href={routes.models} className="text-link mt-4 inline-block">
            Meet the models
          </Link>
        </div>
      </div>
    </section>
  );
}
