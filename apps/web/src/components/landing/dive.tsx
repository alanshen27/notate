"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { getGL, makeProgram } from "@/lib/gl";
import { HERO_STROKE, makePond } from "@/lib/pond";
import { ATOM_FRAGMENT, ATOM_VERTEX, ATOMS } from "./atoms";

const MAX_ZOOM = 44;
const SAMPLE = 192;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** One continuous zoom: a painting, one stroke, its atoms, then Prelude's layers. */
export function Dive({ children, inside }: { children: ReactNode; inside: ReactNode }) {
  const trackRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLParagraphElement>(null);
  const secondRef = useRef<HTMLParagraphElement>(null);
  const insideRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    if (!track || !canvas) return;
    const gl = getGL(canvas);
    if (!gl) {
      track.dataset.still = "";
      return;
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    gl.bindVertexArray(gl.createVertexArray());
    const pond = makePond(gl);
    const atoms = makeProgram(gl, ATOM_VERTEX, ATOM_FRAGMENT);

    // A thumbnail of the painting, so each atom knows its first colour.
    const sample = gl.createTexture();
    const target = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, sample);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SAMPLE, SAMPLE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sample, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(1, 1, 1, 1);

    let raf = 0;
    let visible = true;
    let eased = -1;
    const pointer = { x: 0, y: 0, ex: 0, ey: 0 };

    const frame = (now: number) => {
      raf = 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      const W = Math.round(cssW * dpr);
      const H = Math.round(cssH * dpr);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const rect = track.getBoundingClientRect();
      const raw = still.matches ? 0 : clamp(-rect.top / Math.max(1, rect.height - cssH));
      eased = eased < 0 ? raw : eased + (raw - eased) * 0.14;
      if (Math.abs(raw - eased) < 0.0002) eased = raw;
      const p = eased;
      const time = still.matches ? 0 : now / 1000;
      const aspect = cssW / cssH;
      const portrait = aspect < 1;
      pointer.ex += (pointer.x - pointer.ex) * 0.05;
      pointer.ey += (pointer.y - pointer.ey) * 0.05;

      // Zoom about the rose stroke while it drifts to the middle of the screen.
      const near = smooth(0, 0.46, p) * 0.5 + clamp(p / 0.46) * 0.5;
      const zoom = 1.03 * Math.pow(MAX_ZOOM, near);
      const heroX = portrait ? HERO_STROKE.x * aspect : HERO_STROKE.x;
      const hold = (1 - smooth(0, 0.3, p)) / zoom;
      const cam: [number, number] = [
        HERO_STROKE.x - heroX * hold + (pointer.ex * 0.012) / zoom,
        HERO_STROKE.y - HERO_STROKE.y * hold - (pointer.ey * 0.012) / zoom,
      ];
      const view = { aspect: Math.max(aspect, 1) + 0.4, time, hero: true, zoom, cam };
      const shade: [number, number] = portrait ? [0, 1] : [0.72 / Math.max(1, aspect / 1.6), 0.3];
      const broken = smooth(0.46, 0.62, p);

      gl.clearColor(1, 1, 1, 1);
      if (broken > 0 && broken < 1) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.viewport(0, 0, SAMPLE, SAMPLE);
        gl.clear(gl.COLOR_BUFFER_BIT);
        pond({ ...view, shade, screen: aspect });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, W, H);
      // Underpainting, so no bare canvas shows between strokes.
      if (broken === 0) gl.clearColor(0.42, 0.45, 0.7, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const fade = 1 - smooth(0.05, 0.3, broken);
      if (fade > 0) pond({ ...view, shade, screen: aspect, fade });

      if (broken > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        atoms.use();
        gl.uniform1i(atoms.u("uPaint"), 0);
        gl.uniform2f(atoms.u("uRes"), W, H);
        gl.uniform2f(atoms.u("uAt"), portrait ? 0.5 : 0.7, portrait ? 0.66 : 0.5);
        gl.uniform1f(atoms.u("uBreak"), broken);
        gl.uniform1f(atoms.u("uBuild"), clamp((p - 0.6) / 0.24));
        gl.uniform1f(atoms.u("uTime"), time);
        gl.uniform1f(atoms.u("uSize"), Math.min(H / (portrait ? 92 : 62), W / (portrait ? 46 : 84)));
        gl.uniform1f(atoms.u("uYaw"), 0.55 + pointer.ex * 0.18 + Math.sin(time * 0.15) * 0.1);
        gl.uniform1f(atoms.u("uDpr"), dpr);
        gl.drawArrays(gl.POINTS, 0, ATOMS);
      }

      const show = (el: HTMLElement | null, opacity: number) => {
        if (!el) return;
        el.style.opacity = String(opacity);
        el.style.visibility = opacity <= 0 ? "hidden" : "visible";
      };
      const band = (a: number, b: number) =>
        smooth(a, a + 0.04, p) * (1 - smooth(b - 0.04, b, p));
      show(introRef.current, 1 - smooth(0.02, 0.09, p));
      show(firstRef.current, band(0.13, 0.3));
      show(secondRef.current, band(0.32, 0.49));
      show(insideRef.current, smooth(0.78, 0.85, p));
      if (visible && !still.matches) schedule();
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    });
    const sized = new ResizeObserver(schedule);
    seen.observe(track);
    sized.observe(canvas);
    still.addEventListener("change", schedule);
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      sized.disconnect();
      still.removeEventListener("change", schedule);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  return (
    <section ref={trackRef} className="dive">
      <div className="sticky top-0 h-svh overflow-hidden bg-[#1d4a5c]">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 size-full"
          role="img"
          aria-label="A pond painted in loose brushstrokes. Scrolling zooms into one stroke, down to atoms that form Prelude's eight layers."
        />
        <div
          ref={introRef}
          className="dive-intro relative mx-auto flex h-full max-w-[1400px] flex-col justify-end px-6 pb-12 text-white sm:px-10 sm:pb-20"
        >
          {children}
        </div>
        <p ref={firstRef} className="dive-caption" style={{ opacity: 0 }}>
          Up close, a painting is only strokes.
        </p>
        <p ref={secondRef} className="dive-caption" style={{ opacity: 0 }}>
          Up close, music is only notes.
        </p>
        <div
          ref={insideRef}
          style={{ opacity: 0, visibility: "hidden" }}
          className="absolute inset-x-0 bottom-0 mx-auto max-w-[1400px] px-6 pb-8 sm:px-10 landscape:inset-y-0 landscape:flex landscape:flex-col landscape:justify-center landscape:pb-0"
        >
          {inside}
        </div>
      </div>
    </section>
  );
}
