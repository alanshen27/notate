"use client";

import { useCallback, useRef, type ReactNode } from "react";
import type { Scene } from "@/lib/painting";
import { clamp, show, smooth, useScrollScene, type Moment } from "@/lib/use-scroll-scene";

const LINE = "Every piece of music is written one note at a time.".split(" ");

/** The opening played backwards: the flecks return and paint the pond again. */
export function Finale({ children }: { children: ReactNode }) {
  const trackRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lineRef = useRef<HTMLParagraphElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const scene = useCallback(({ p, time, width, height, pointer }: Moment): Scene => {
    const line = lineRef.current;
    if (line) {
      show(line, 1 - smooth(0.46, 0.56, p));
      Array.from(line.children).forEach((word, i) => {
        const at = 0.02 + (i / LINE.length) * 0.32;
        (word as HTMLElement).style.opacity = String(0.14 + 0.86 * smooth(at, at + 0.05, p));
      });
    }
    show(veilRef.current, 1 - smooth(0, 0.08, p));
    show(shadeRef.current, smooth(0.78, 0.92, p));
    show(endRef.current, smooth(0.82, 0.93, p));
    return {
      zoom: 1.07 + 0.25 * (1 - smooth(0.4, 1, p)),
      focus: [width < height ? 0.71 : 0.5, 0.5],
      burst: 1 - clamp((p - 0.3) / 0.52),
      clear: 0.76 * (1 - smooth(0.44, 0.62, p)),
      time,
      light: [0.5 + pointer.x, 0.5 - pointer.y],
      background: [1, 1, 1, 0],
    };
  }, []);
  useScrollScene(trackRef, canvasRef, scene, false);

  return (
    <footer ref={trackRef} className="finale mt-24 sm:mt-32">
      <div className="finale-stage">
        <picture>
          <source media="(max-width: 700px)" srcSet="/art/pond-small.webp" />
          { }
          <img src="/art/pond.webp" alt="" loading="lazy" className="finale-still" />
        </picture>
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
        <div ref={veilRef} className="finale-veil" />
        <div ref={shadeRef} className="finale-shade" />
        <p ref={lineRef} className="finale-line font-display">
          {LINE.map((word, i) => (
            <span key={i}>{word} </span>
          ))}
        </p>
        <div ref={endRef} className="finale-end">
          {children}
        </div>
      </div>
    </footer>
  );
}
