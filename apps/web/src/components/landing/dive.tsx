"use client";

import { useCallback, useRef, type ReactNode } from "react";
import { TornEdge } from "@/components/torn-edge";
import { PETAL, spanFor, type Scene } from "@/lib/painting";
import { clamp, show, smooth, useScrollScene, type Moment } from "@/lib/use-scroll-scene";

const MAX_ZOOM = 14;
const FIRST_ZOOM = 1.07;

/** One long zoom: a painting, one petal, the blast, then Prelude built from the flecks. */
export function Dive({ children, inside }: { children: ReactNode; inside: ReactNode }) {
  const trackRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLParagraphElement>(null);
  const secondRef = useRef<HTMLParagraphElement>(null);
  const insideRef = useRef<HTMLDivElement>(null);

  const scene = useCallback(({ p, time, width, height, pointer }: Moment): Scene => {
    const aspect = width / height;
    const portrait = aspect < 1;
    const band = (a: number, b: number) =>
      smooth(a, a + 0.03, p) * (1 - smooth(b - 0.03, b, p));
    show(introRef.current, 1 - smooth(0.02, 0.08, p));
    show(shadeRef.current, 1 - smooth(0.04, 0.16, p));
    show(firstRef.current, band(0.11, 0.23));
    show(secondRef.current, band(0.25, 0.37));
    show(insideRef.current, smooth(0.8, 0.87, p));

    // Zoom about the petal while it drifts to the middle of the screen.
    const near = smooth(0, 0.38, p) * 0.5 + clamp(p / 0.38) * 0.5;
    const pull = 1 + 0.12 * smooth(0.36, 0.44, p);
    const zoom = FIRST_ZOOM * Math.pow(MAX_ZOOM / FIRST_ZOOM, near) * pull;
    const [spanX, spanY] = spanFor(aspect, FIRST_ZOOM);
    const home = [
      Math.min(1 - spanX / 2, portrait ? PETAL.x - 0.04 : 0.5),
      Math.min(1 - spanY / 2, 0.5),
    ];
    const hold = ((1 - smooth(0, 0.28, p)) * FIRST_ZOOM) / zoom;

    // Room for Prelude: beside the text, or above it on a phone.
    const left = Math.max(40, (width - 1320) / 2);
    const from = portrait ? 20 : Math.max(width * 0.47, left + 440);
    const to = portrait ? width - 20 : width - left;
    const top = 88;
    const bottom = portrait ? height * 0.54 : height - 40;
    return {
      zoom,
      focus: [
        PETAL.x + (home[0] - PETAL.x) * hold + (pointer.x * 0.008) / zoom,
        PETAL.y + (home[1] - PETAL.y) * hold + (pointer.y * 0.008) / zoom,
      ],
      swell: smooth(0.36, 0.44, p),
      burst: clamp((p - 0.44) / 0.24),
      build: clamp((p - 0.62) / 0.22),
      time,
      light: [0.5 + pointer.x, 0.5 - pointer.y],
      background: [0.071, 0.1, 0.235, 1],
      at: [(from + to) / 2 / width, (top + bottom) / 2 / height],
      unit: Math.min((to - from) / 80, (bottom - top) / 54),
      yaw: (portrait ? 0.18 : 0.3) + pointer.x * 0.12 + Math.sin(time * 0.2) * 0.05,
    };
  }, []);
  useScrollScene(trackRef, canvasRef, scene, true);

  return (
    <section ref={trackRef} className="dive">
      <div className="dive-stage">
        <picture>
          <source media="(max-width: 700px)" srcSet="/art/pond-small.webp" />
          { }
          <img src="/art/pond.webp" alt="" fetchPriority="high" className="dive-still" />
        </picture>
        <canvas
          ref={canvasRef}
          className="absolute inset-0 size-full"
          style={{ opacity: 0 }}
          role="img"
          aria-label="An oil painting of a lily pond. Scrolling zooms into one petal, which bursts into flecks of paint that settle into Prelude's eight layers."
        />
        <div ref={shadeRef} className="dive-shade" />
        <div
          ref={introRef}
          className="dive-intro relative mx-auto flex h-svh max-w-[1400px] flex-col justify-end px-6 pb-12 text-white sm:px-10 sm:pb-20"
        >
          {children}
        </div>
        <p ref={firstRef} className="dive-caption" style={{ opacity: 0 }}>
          Up close, a painting is only strokes.
        </p>
        <p ref={secondRef} className="dive-caption" style={{ opacity: 0 }}>
          Up close, music is only notes.
        </p>
        <div ref={insideRef} style={{ opacity: 0, visibility: "hidden" }} className="dive-inside">
          {inside}
        </div>
      </div>
      <TornEdge flip />
    </section>
  );
}
