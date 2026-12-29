"use client";

import { useEffect, useRef } from "react";
import { getGL, makePass } from "@/lib/gl";
import { cn } from "@/lib/utils";

type Mood = "none" | "Q1" | "Q2" | "Q3" | "Q4";

type Props = {
  mood?: Mood;
  busy?: boolean;
  playing?: boolean;
  getLevel?: () => number;
  disabled?: boolean;
  onClick?: () => void;
  label: string;
};

const INK: Record<Mood, [number, number, number]> = {
  none: [0, 0, 0],
  Q1: [0.87, 0.62, 0.05],
  Q2: [0.84, 0.2, 0.13],
  Q3: [0.23, 0.16, 0.47],
  Q4: [0.12, 0.55, 0.52],
};

const BLOB = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes, uPointer;
uniform float uTime, uLevel, uBusy, uCell;
uniform vec3 uInk;

void main() {
  vec2 px = gl_FragCoord.xy - uRes * 0.5;
  float row = floor(px.y / (uCell * 0.8660254) + 0.5);
  float off = mod(abs(row), 2.0) * 0.5;
  vec2 c = vec2((floor(px.x / uCell - off + 0.5) + off) * uCell, row * uCell * 0.8660254);

  vec2 p = c / (uRes.y * 0.5);
  float r = length(p);
  const float R = 0.66;

  // A clean disc, a little lighter on the left like the logo.
  float disc = smoothstep(R + 0.015, R - 0.16, r);
  float ink = disc * mix(0.5, 1.0, smoothstep(-0.6, 0.35, p.x + p.y * 0.25));

  // At rest it breathes. While writing, a sweep circles it.
  ink *= 1.0 - 0.1 * (0.5 + 0.5 * sin(r * 9.0 - uTime * 1.6)) * (1.0 - uBusy);
  float turn = fract((atan(p.y, p.x) + uTime * 2.2) / 6.2831853);
  ink *= mix(1.0, 0.18 + 0.82 * turn * turn, uBusy);

  // Sound leaves the disc as rings.
  float ring = pow(0.5 + 0.5 * sin(r * 26.0 - uTime * 9.0), 3.0);
  float loud = min(1.0, uLevel * 4.0);
  ink = mix(ink, ink * (0.45 + 0.55 * ring), loud * 0.8);
  ink = max(ink, ring * loud * 0.7 * smoothstep(1.0, 0.7, r) * step(R - 0.1, r));

  // Dots give way under the pointer.
  vec2 m = p - uPointer;
  ink *= 1.0 - 0.75 * exp(-dot(m, m) * 22.0);
  float a = clamp(0.5 - (length(px - c) - uCell * 0.5 * sqrt(ink)), 0.0, 1.0) * step(0.02, ink);
  o = vec4(uInk * a, a);
}`;

/** A disc of dots: sweeps while the model writes, sends out rings while it plays. */
export function LivingBlob({
  mood = "none",
  busy = false,
  playing = false,
  getLevel,
  disabled,
  onClick,
  label,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ mood, busy, playing, getLevel });

  useEffect(() => {
    stateRef.current = { mood, busy, playing, getLevel };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas && getGL(canvas, true);
    if (!canvas || !gl) return;
    const pass = makePass(gl, BLOB);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.15 : 1;
    const ink = [...INK.none];
    const pointer = { x: 9, y: 9 };
    let level = 0;
    let stir = 0;
    let time = 0;
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const s = stateRef.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      stir += ((s.busy ? 1 : 0) - stir) * 0.06;
      level += ((s.playing ? (s.getLevel?.() ?? 0) : 0) - level) * 0.25;
      time += dt * calm * (1 + stir * 1.5);
      INK[s.mood].forEach((v, i) => (ink[i] += (v - ink[i]) * 0.08));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.round(canvas.clientWidth * dpr);
      if (canvas.width !== size) canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
      pass.use();
      gl.uniform2f(pass.u("uRes"), size, size);
      gl.uniform2f(pass.u("uPointer"), pointer.x, pointer.y);
      gl.uniform1f(pass.u("uTime"), time);
      gl.uniform1f(pass.u("uLevel"), level * calm);
      gl.uniform1f(pass.u("uBusy"), stir * calm);
      gl.uniform1f(pass.u("uCell"), 6.5 * dpr);
      gl.uniform3f(pass.u("uInk"), ink[0], ink[1], ink[2]);
      pass.draw();
      raf = requestAnimationFrame(tick);
    };
    const onPointer = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = 1 - ((e.clientY - r.top) / r.height) * 2;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "relative size-48 rounded-full outline-none sm:size-56",
        "focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-8",
        "disabled:cursor-wait"
      )}
    >
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute -inset-[16%] size-[132%] max-w-none"
      />
    </button>
  );
}
