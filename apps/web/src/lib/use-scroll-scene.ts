import { useEffect, type RefObject } from "react";
import { makePainting, type Scene } from "./painting";

export const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function show(el: HTMLElement | null, opacity: number) {
  if (!el) return;
  el.style.opacity = String(opacity);
  el.style.visibility = opacity <= 0 ? "hidden" : "visible";
}

export type Moment = {
  /** 0 when the track pins, 1 when it lets go. */
  p: number;
  time: number;
  width: number;
  height: number;
  pointer: { x: number; y: number };
};

/**
 * Draws a painting on a pinned canvas, driven by how far its track has scrolled.
 * With reduced motion nothing runs, and the still picture underneath is shown.
 */
export function useScrollScene(
  trackRef: RefObject<HTMLElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  scene: (moment: Moment) => Scene,
  closeUps: boolean
) {
  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    if (!track || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      track.dataset.still = "";
      return;
    }
    let raf = 0;
    let visible = false;
    let eased = -1;
    const pointer = { x: 0, y: 0 };
    const aim = { x: 0, y: 0 };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const painting = makePainting(canvas, { closeUps, onLoad: wake });
    if (!painting) {
      track.dataset.still = "";
      return;
    }
    function frame(now: number) {
      raf = 0;
      const width = canvas!.clientWidth;
      const height = canvas!.clientHeight;
      const rect = track!.getBoundingClientRect();
      const raw = clamp(-rect.top / Math.max(1, rect.height - height));
      eased = eased < 0 ? raw : eased + (raw - eased) * 0.14;
      if (Math.abs(raw - eased) < 0.0002) eased = raw;
      pointer.x += (aim.x - pointer.x) * 0.05;
      pointer.y += (aim.y - pointer.y) * 0.05;
      const drawn = painting!.draw(scene({ p: eased, time: now / 1000, width, height, pointer }));
      if (drawn) canvas!.style.opacity = "1";
      if (visible) wake();
    }
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      aim.x = (e.clientX / window.innerWidth) * 2 - 1;
      aim.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    const sized = new ResizeObserver(wake);
    seen.observe(track);
    sized.observe(canvas);
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      painting.dispose();
      seen.disconnect();
      sized.disconnect();
      window.removeEventListener("pointermove", onPointer);
    };
  }, [trackRef, canvasRef, scene, closeUps]);
}
