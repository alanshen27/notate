"use client";

import { useEffect, useRef } from "react";
import { getGL } from "@/lib/gl";
import { makePond } from "@/lib/pond";

/** The pond from the hero, with its top edge left unfinished. */
export function PondBackdrop({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas && getGL(canvas, true);
    if (!canvas || !gl) return;
    gl.bindVertexArray(gl.createVertexArray());
    const pond = makePond(gl);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let visible = false;
    const frame = (now: number) => {
      raf = 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      pond({ aspect: w / h, time: still.matches ? 0 : now / 1000 + 40, top: 0.4, shade: [0, 1.1] });
      if (visible && !still.matches) wake();
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    const sized = new ResizeObserver(wake);
    seen.observe(canvas);
    sized.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      sized.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={className} />;
}
