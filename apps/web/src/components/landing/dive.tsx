"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { getGL, makePass } from "@/lib/gl";
import { DOTS, SCENE } from "./dive-shaders";

const RED = [229 / 255, 38 / 255, 31 / 255] as const;
const FOCAL = 2.3;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const expLerp = (a: number, b: number, t: number) => a * Math.pow(b / a, t);

function formatWidth(metres: number) {
  if (metres >= 1) return `${metres.toFixed(1)} m`;
  if (metres >= 0.01) return `${Math.round(metres * 100)} cm`;
  return `${(metres * 1000).toFixed(1)} mm`;
}

/** One continuous zoom: grand piano, sheet music, notehead, a single dot of ink. */
export function Dive({ children }: { children: ReactNode }) {
  const trackRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLParagraphElement>(null);
  const secondRef = useRef<HTMLParagraphElement>(null);
  const scaleRef = useRef<HTMLParagraphElement>(null);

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
    const scene = makePass(gl, SCENE);
    const dots = makePass(gl, DOTS);
    const texture = gl.createTexture();
    const target = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    let texW = 0;
    let texH = 0;
    let raf = 0;
    let visible = true;
    let eased = -1;
    const pointer = { x: 0.5, y: 0.5, ex: 0.5, ey: 0.5 };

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

      const portrait = cssW < cssH;
      const aspect = cssW / cssH;
      const far = portrait ? Math.max(5.2, 3.3 / aspect) * Math.max(1, 780 / cssH) : 4.1;
      const near = smooth(0.0, 0.82, p) * 0.55 + clamp(p / 0.82) * 0.45;
      const dist = expLerp(far, 0.0045, near) * expLerp(1, 0.4, smooth(0.8, 0.95, p));

      // The page is the pivot, so it sits off-centre first and drifts to the middle.
      const settle = smooth(0.02, 0.4, p);
      const fx = W * ((portrait ? 0.55 : 0.7) * (1 - settle) + 0.5 * settle);
      const fy = H * ((portrait ? 0.79 : 0.56) * (1 - settle) + 0.5 * settle);

      const base = Math.max(portrait ? 4.2 : 5.5, cssW / 260) * dpr;
      const cell = expLerp(base, Math.hypot(W, H) * 2.3, Math.pow(smooth(0.8, 0.97, p), 1.4));
      const halfW = Math.ceil(Math.max(fx, W - fx) / cell) + 3;
      const halfH = Math.ceil(Math.max(fy, H - fy) / (cell * 0.866)) + 3;
      const needW = halfW * 2 + 1;
      const needH = halfH * 2 + 1;
      if (needW > texW || needH > texH) {
        texW = Math.max(texW, needW);
        texH = Math.max(texH, needH);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, texW, texH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0
        );
      }
      pointer.ex += (pointer.x - pointer.ex) * 0.08;
      pointer.ey += (pointer.y - pointer.ey) * 0.08;

      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, needW, needH);
      scene.use();
      gl.uniform2f(scene.u("uRes"), W, H);
      gl.uniform2f(scene.u("uHalf"), halfW, halfH);
      gl.uniform2f(scene.u("uPointer"), pointer.ex * W - fx, (1 - pointer.ey) * H - fy);
      gl.uniform1f(scene.u("uCell"), cell);
      gl.uniform1f(scene.u("uDist"), dist);
      gl.uniform1f(scene.u("uTurn"), smooth(0.02, 0.5, p));
      gl.uniform1f(scene.u("uSway"), still.matches ? 0 : (pointer.ex - 0.5) * 0.35);
      gl.uniform1f(scene.u("uTime"), still.matches ? 0 : now / 1000);
      scene.draw();

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      dots.use();
      gl.uniform1i(dots.u("uScene"), 0);
      gl.uniform2f(dots.u("uFocus"), fx, fy);
      gl.uniform2f(dots.u("uHalf"), halfW, halfH);
      gl.uniform1f(dots.u("uCell"), cell);
      gl.uniform3f(dots.u("uRed"), ...RED);
      dots.draw();

      if (introRef.current) {
        const gone = smooth(0.03, 0.12, p);
        introRef.current.style.opacity = String(1 - gone);
        introRef.current.style.visibility = gone >= 1 ? "hidden" : "visible";
      }
      const band = (a: number, b: number) =>
        String(smooth(a, a + 0.05, p) * (1 - smooth(b - 0.05, b, p)));
      if (firstRef.current) firstRef.current.style.opacity = band(0.26, 0.5);
      if (secondRef.current) secondRef.current.style.opacity = band(0.52, 0.8);
      if (scaleRef.current) {
        scaleRef.current.textContent = formatWidth((2 * dist * aspect) / FOCAL);
        scaleRef.current.style.opacity = String(1 - smooth(0.8, 0.86, p));
      }
      if (visible && !still.matches) schedule();
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointer.x = e.clientX / window.innerWidth;
      pointer.y = e.clientY / window.innerHeight;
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
      <div className="sticky top-0 h-svh overflow-hidden">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 size-full"
          role="img"
          aria-label="A grand piano drawn in dots. One note on its sheet music is red."
        />
        <div
          ref={introRef}
          className="dive-intro relative mx-auto flex h-full max-w-[1400px] flex-col justify-end px-6 [padding-bottom:6rem] sm:px-10 landscape:justify-center landscape:[padding-bottom:0]"
        >
          {children}
        </div>
        <p ref={firstRef} className="dive-caption" style={{ opacity: 0 }}>
          Music is a line of notes.
        </p>
        <p ref={secondRef} className="dive-caption" style={{ opacity: 0 }}>
          A model learns to predict the next one.
        </p>
        <p
          ref={scaleRef}
          aria-hidden
          className="dive-scale font-dot absolute right-6 bottom-6 text-2xl tabular-nums sm:right-10 sm:bottom-8 sm:text-4xl"
        />
      </div>
    </section>
  );
}
