"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { continueNotes, generatePhrase, type SynthNote } from "@/lib/api";
import { brush, INK, pitchColor } from "@/lib/brush";
import { routes } from "@/lib/routes";
import { PRESETS, SynthEngine } from "@/lib/synth";

const TEMPO = 100;
const STEP = 60 / TEMPO / 4;
const PROMPT_STEPS = 16;
const TOTAL_STEPS = 64;
/** White keys from C4 to A5, one per row while writing the prompt. */
const KEYS = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81];
const NAMES = ["C", "D", "E", "F", "G", "A", "B"];

type Note = { pitch: number; step: number; length: number; velocity: number; ai?: boolean };
type Phase = "prompt" | "writing" | "done";

const n = (pitch: number, step: number, length: number): Note => ({
  pitch,
  step,
  length,
  velocity: 92,
});

const STARTERS: { label: string; notes: Note[] }[] = [
  { label: "A climb", notes: [n(60, 0, 2), n(64, 2, 2), n(67, 4, 2), n(72, 6, 4), n(71, 10, 2), n(74, 12, 4)] },
  {
    label: "Two chords",
    notes: [n(60, 0, 8), n(64, 0, 8), n(67, 0, 8), n(65, 8, 8), n(69, 8, 8), n(72, 8, 8)],
  },
  { label: "A question", notes: [n(76, 0, 3), n(74, 3, 1), n(72, 4, 4), n(69, 8, 2), n(71, 10, 6)] },
  { label: "A falling line", notes: [n(81, 0, 2), n(79, 2, 2), n(76, 4, 4), n(74, 8, 2), n(72, 10, 2), n(69, 12, 4)] },
];

const row = (pitch: number) => {
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (pitch <= KEYS[i + 1]) return i + (pitch - KEYS[i]) / (KEYS[i + 1] - KEYS[i]);
  }
  return KEYS.length - 1 + (pitch - KEYS[KEYS.length - 1]) / 2;
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function toNotes(raw: SynthNote[], from: number): Note[] {
  const seen = new Set<string>();
  const out: Note[] = [];
  for (const r of raw) {
    const step = Math.round(r.start / STEP);
    const key = `${step}:${r.pitch}`;
    if (step < from || step >= TOTAL_STEPS || seen.has(key)) continue;
    seen.add(key);
    const length = Math.min(TOTAL_STEPS - step, Math.max(1, Math.round(r.duration / STEP)));
    out.push({ pitch: r.pitch, step, length, velocity: r.velocity, ai: true });
  }
  return out.sort((a, b) => a.step - b.step || a.pitch - b.pitch);
}

/** Prompt Prelude with notes. Yours are ink, and its answer is painted in colour. */
export function Playground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SynthEngine | null>(null);
  const [notes, setNotes] = useState<Note[]>(STARTERS[0].notes);
  const [answer, setAnswer] = useState<Note[]>([]);
  const [phase, setPhase] = useState<Phase>("prompt");
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ step: number; key: number } | null>(null);

  const sceneRef = useRef({ notes, answer, phase, cursor });
  const startedRef = useRef<number | null>(null);
  const paintedRef = useRef(0);
  const wakeRef = useRef<() => void>(() => {});
  const requestRef = useRef(0);
  /** Timed here because the synth also reports late stops from earlier sounds. */
  const timerRef = useRef(0);
  const dragRef = useRef<{ note: Note; step: number } | null>(null);

  useEffect(() => {
    sceneRef.current = { notes, answer, phase, cursor };
    wakeRef.current();
  }, [notes, answer, phase, cursor]);

  const engine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new SynthEngine();
      engineRef.current.setParams(PRESETS["Neon Keys"]);
    }
    return engineRef.current;
  }, []);

  const stop = useCallback(() => {
    window.clearTimeout(timerRef.current);
    engineRef.current?.stop();
    startedRef.current = null;
    setPlaying(false);
  }, []);

  useEffect(
    () => () => {
      requestRef.current++;
      stop();
    },
    [stop]
  );

  const play = useCallback(
    async (list: Note[]) => {
      stop();
      const e = engine();
      try {
        await e.play(
          list.map((x) => ({
            pitch: x.pitch,
            start: x.step * STEP,
            duration: x.length * STEP * 0.96,
            velocity: x.velocity,
          })),
          { simple: true }
        );
        startedRef.current = performance.now();
        const end = Math.max(...list.map((x) => x.step + x.length)) * STEP;
        timerRef.current = window.setTimeout(stop, end * 1000 + 300);
        setPlaying(true);
        wakeRef.current();
      } catch {
        setError("Your browser blocked audio. Allow sound for this site, then play again.");
      }
    },
    [engine, stop]
  );

  const blip = useCallback(
    (pitch: number) => {
      void engine()
        .play([{ pitch, start: 0, duration: 0.28, velocity: 80 }], { simple: true })
        .catch(() => {});
    },
    [engine]
  );

  const ask = useCallback(
    async (prompt: Note[]) => {
      const request = ++requestRef.current;
      engine().unlock();
      stop();
      setError(null);
      setAnswer([]);
      setNotes(prompt);
      setPhase("writing");
      setSlow(false);
      const timer = window.setTimeout(() => setSlow(true), 9000);
      try {
        const out = prompt.length
          ? await continueNotes({
              notes: prompt.map((x) => ({
                pitch: x.pitch,
                start: x.step * STEP,
                duration: x.length * STEP,
                velocity: x.velocity,
              })),
              max_new_tokens: 280,
              temperature: 0.95,
              emotion: "none",
              instrument: "piano",
              tempo: TEMPO,
            })
          : await generatePhrase({ max_new_tokens: 280, temperature: 1 });
        if (request !== requestRef.current) return;
        const end = Math.max(0, ...prompt.map((x) => x.step + x.length));
        const next = toNotes(out.notes ?? [], end);
        if (!next.length) throw new Error("empty");
        paintedRef.current = performance.now();
        setAnswer(next);
        setPhase("done");
        void play([...prompt, ...next]);
      } catch (err) {
        if (request !== requestRef.current) return;
        setPhase("prompt");
        setError(
          err instanceof Error && err.message === "empty"
            ? "Prelude answered with silence. Ask again, or change a note."
            : "Prelude can’t be reached right now. Your notes are still here, so try again in a minute."
        );
      } finally {
        window.clearTimeout(timer);
      }
    },
    [engine, play, stop]
  );

  const edit = () => {
    requestRef.current++;
    stop();
    setAnswer([]);
    setPhase("prompt");
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let wide = 0;
    let low = 48;
    let high = 84;
    let last = performance.now();

    const draw = (now: number) => {
      raf = 0;
      const s = sceneRef.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const goal = s.phase === "prompt" ? 0 : 1;
      wide = still ? goal : wide + (goal - wide) * (1 - Math.exp(-dt * 5));
      if (Math.abs(goal - wide) < 0.001) wide = goal;
      const all = [...s.notes, ...s.answer];
      const min = Math.min(55, ...all.map((x) => x.pitch)) - 2;
      const max = Math.max(79, ...all.map((x) => x.pitch)) + 2;
      const ease = still ? 1 : 1 - Math.exp(-dt * 6);
      low += (min - low) * ease;
      high += (max - high) * ease;

      const dx = w / Math.exp(mix(Math.log(PROMPT_STEPS), Math.log(TOTAL_STEPS), wide));
      const rowA = h / KEYS.length;
      const rowB = h / (high - low + 1);
      const y = (pitch: number) =>
        mix((KEYS.length - 0.5 - row(pitch)) * rowA, (high - pitch + 0.5) * rowB, wide);
      const thick = mix(rowA * 0.86, Math.min(26, Math.max(9, rowB * 1.5)), wide);
      const head = startedRef.current === null ? -9 : (now - startedRef.current) / 1000 / STEP;

      // Where a note can go.
      if (wide < 0.98) {
        ctx.fillStyle = INK;
        for (let c = 0; c < PROMPT_STEPS; c++) {
          for (let k = 0; k < KEYS.length; k++) {
            ctx.globalAlpha = (c % 4 ? 0.11 : 0.24) * (1 - wide);
            ctx.beginPath();
            ctx.arc((c + 0.5) * dx, (k + 0.5) * rowA, 1.8, 0, 7);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      }

      // While Prelude thinks, thin washes of colour move across the empty bars.
      if (s.phase === "writing" && wide > 0.05) {
        const from = Math.max(0, ...s.notes.map((x) => x.step + x.length));
        for (let i = 0; i < 46; i++) {
          const r = (k: number) => {
            const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5;
            return v - Math.floor(v);
          };
          const life = still ? 0.5 : (now / 2600 + r(1)) % 1;
          const step = from + r(2) * (TOTAL_STEPS - from - 6);
          const pitch = mix(low + 2, high - 2, r(3));
          ctx.globalAlpha = Math.sin(life * Math.PI) * 0.3 * wide;
          brush(ctx, step * dx, y(pitch), (3 + r(4) * 5) * dx, thick * 1.5, pitchColor(pitch), i, Math.min(1, life * 2));
        }
        ctx.globalAlpha = 1;
      }

      const since = (now - paintedRef.current) / 1000;
      let drying = false;
      all.forEach((x) => {
        const done = !x.ai || still ? 1 : Math.min(1, Math.max(0, (since - (x.step - 8) * 0.03) / 0.4));
        if (done < 1) drying = true;
        const sounding = head >= x.step && head < x.step + x.length;
        const swell = sounding ? 1 + 0.45 * Math.exp(-(head - x.step) * 0.5) : 1;
        const size = thick * swell;
        const length = Math.max(x.length * dx - 2, size * 1.05);
        const seed = x.pitch * 3.1 + x.step * 1.7 + (x.ai ? 50 : 0);
        brush(ctx, x.step * dx + 1, y(x.pitch), length, size, x.ai ? pitchColor(x.pitch) : INK, seed, done);
      });

      if (s.cursor && s.phase === "prompt") {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse((s.cursor.step + 0.5) * dx, y(KEYS[s.cursor.key]), dx * 0.46, rowA * 0.46, 0, 0, 7);
        ctx.stroke();
      }
      const moving = Math.abs(min - low) > 0.02 || Math.abs(max - high) > 0.02;
      if (s.phase === "writing" || wide !== goal || drying || moving || startedRef.current !== null) wake();
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    wakeRef.current = wake;
    const sized = new ResizeObserver(wake);
    sized.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      sized.disconnect();
    };
  }, []);

  const cellAt = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const clampTo = (v: number, top: number) => Math.min(top, Math.max(0, Math.floor(v)));
    return {
      step: clampTo(((e.clientX - r.left) / r.width) * PROMPT_STEPS, PROMPT_STEPS - 1),
      key: KEYS.length - 1 - clampTo(((e.clientY - r.top) / r.height) * KEYS.length, KEYS.length - 1),
    };
  };
  const toggleAt = (step: number, key: number) => {
    const pitch = KEYS[key];
    const hit = notes.find((x) => x.pitch === pitch && step >= x.step && step < x.step + x.length);
    setError(null);
    if (hit) {
      setNotes(notes.filter((x) => x !== hit));
      return null;
    }
    const next = notes.find((x) => x.pitch === pitch && x.step > step);
    const note = n(pitch, step, Math.min(2, PROMPT_STEPS - step, next ? next.step - step : 2));
    setNotes([...notes, note]);
    blip(pitch);
    return note;
  };

  const prompting = phase === "prompt";
  const keyName = cursor ? `${NAMES[cursor.key % 7]}${cursor.key < 7 ? 4 : 5}, step ${cursor.step + 1}` : "";

  return (
    <section className="mx-auto flex max-w-[1080px] flex-col px-4 pt-28 sm:px-8 sm:pt-32">
      <h1 className="font-display text-center text-[clamp(2.4rem,5.4vw,4.25rem)] leading-[1.02] text-balance">
        Give Prelude a few notes.
      </h1>

      <div className="mt-8 rounded-[2rem] bg-wash p-3 sm:mt-10 sm:p-5">
        <canvas
          ref={canvasRef}
          tabIndex={prompting ? 0 : -1}
          role={prompting ? "application" : "img"}
          aria-label={
            prompting
              ? "Prompt. Arrow keys move, space adds or removes a note, enter asks Prelude."
              : "Your notes in ink, followed by Prelude’s in colour."
          }
          className="block h-[clamp(250px,44svh,430px)] w-full rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-ink"
          style={{ touchAction: prompting ? "none" : "auto", cursor: prompting ? "crosshair" : "default" }}
          onPointerDown={(e) => {
            if (!prompting) return;
            setCursor(null);
            const at = cellAt(e);
            const note = toggleAt(at.step, at.key);
            if (note) {
              dragRef.current = { note, step: at.step };
              e.currentTarget.setPointerCapture(e.pointerId);
            }
          }}
          onPointerMove={(e) => {
            const drag = dragRef.current;
            if (!drag) return;
            const { step } = cellAt(e);
            if (step === drag.step) return;
            drag.step = step;
            const { note } = drag;
            const length = Math.max(1, step - note.step + 1);
            const longer = { ...note, length };
            drag.note = longer;
            setNotes((list) =>
              list
                .filter((x) => x === note || x.pitch !== note.pitch || x.step < note.step || x.step >= note.step + length)
                .map((x) => (x === note ? longer : x))
            );
          }}
          onPointerUp={() => (dragRef.current = null)}
          onPointerCancel={() => (dragRef.current = null)}
          onBlur={() => setCursor(null)}
          onKeyDown={(e) => {
            if (!prompting) return;
            const at = cursor ?? { step: 0, key: 4 };
            const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
            if (move) {
              setCursor({
                step: Math.min(PROMPT_STEPS - 1, Math.max(0, at.step + (cursor ? move[0] : 0))),
                key: Math.min(KEYS.length - 1, Math.max(0, at.key + (cursor ? move[1] : 0))),
              });
            } else if (e.key === " ") {
              setCursor(at);
              toggleAt(at.step, at.key);
            } else if (e.key === "Enter" && notes.length) {
              void ask(notes);
            } else return;
            e.preventDefault();
          }}
        />
        <div className="mt-3 flex min-h-12 flex-wrap items-center gap-2 sm:mt-4">
          <p className="mr-auto w-full pl-2 text-neutral-600 sm:w-auto" role="status">
            {phase === "writing"
              ? slow
                ? "Still writing. The first answer can take a minute."
                : "Prelude is writing…"
              : phase === "done"
                ? "The ink is yours. The colour is Prelude."
                : "Tap to add a note. Drag to hold it."}
            <span className="sr-only"> {keyName}</span>
          </p>
          {prompting && (
            <>
              {notes.length > 0 && (
                <button type="button" className="pill pill-sm pill-quiet" onClick={() => setNotes([])}>
                  Clear
                </button>
              )}
              <button
                type="button"
                className="pill pill-ink"
                disabled={!notes.length}
                onClick={() => void ask(notes)}
              >
                Continue
              </button>
            </>
          )}
          {phase === "writing" && (
            <button type="button" className="pill pill-paper" onClick={edit}>
              Cancel
            </button>
          )}
          {phase === "done" && (
            <>
              <button type="button" className="pill pill-sm pill-quiet" onClick={edit}>
                Edit notes
              </button>
              <button type="button" className="pill pill-paper" onClick={() => void ask(notes)}>
                Try again
              </button>
              <button
                type="button"
                className="pill pill-ink"
                onClick={() => (playing ? stop() : void play([...notes, ...answer]))}
              >
                {playing ? "Stop" : "Play"}
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-center text-destructive">
          {error}
        </p>
      )}

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {STARTERS.map((x) => (
          <button
            key={x.label}
            type="button"
            disabled={phase === "writing"}
            className="pill pill-sm pill-soft"
            onClick={() => {
              edit();
              setError(null);
              setNotes(x.notes);
              void play(x.notes);
            }}
          >
            {x.label}
          </button>
        ))}
        <button
          type="button"
          disabled={phase === "writing"}
          className="pill pill-sm pill-soft"
          onClick={() => void ask([])}
        >
          Start from silence
        </button>
      </div>

      <p className="mt-12 text-center text-neutral-600">
        For longer pieces, use{" "}
        <Link href={routes.app} className="text-link">
          clavier
        </Link>
        .
      </p>
    </section>
  );
}
