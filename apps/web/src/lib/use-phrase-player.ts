"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PHRASE, STEP_SECONDS } from "@/components/landing/phrase-data";
import { PRESETS, SynthEngine } from "@/lib/synth";

const LENGTH_MS = Math.max(...PHRASE.map((n) => n.step + n.length)) * STEP_SECONDS * 1000;

/** Only one phrase sounds at a time, wherever it was started. */
let stopCurrent: (() => void) | null = null;

export function usePhrasePlayer(onChange?: () => void) {
  const engineRef = useRef<SynthEngine | null>(null);
  /** performance.now() at the first note, or null when silent. */
  const startedRef = useRef<number | null>(null);
  const finishRef = useRef<(() => void) | null>(null);
  const changeRef = useRef(onChange);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    changeRef.current = onChange;
  });
  useEffect(() => () => finishRef.current?.(), []);

  const toggle = useCallback(async () => {
    if (finishRef.current) {
      finishRef.current();
      return;
    }
    stopCurrent?.();
    const engine = (engineRef.current ??= new SynthEngine());
    let timer = 0;
    const finish = () => {
      if (finishRef.current !== finish) return;
      finishRef.current = null;
      if (stopCurrent === finish) stopCurrent = null;
      window.clearTimeout(timer);
      startedRef.current = null;
      engine.stop();
      setPlaying(false);
      changeRef.current?.();
    };
    finishRef.current = finish;
    stopCurrent = finish;
    setError(null);
    setPlaying(true);
    engine.setParams(PRESETS["Neon Keys"]);
    try {
      await engine.play(
        PHRASE.map((n) => ({
          pitch: n.pitch,
          start: n.step * STEP_SECONDS,
          duration: n.length * STEP_SECONDS * 0.98,
          velocity: n.velocity,
        }))
      );
      if (finishRef.current !== finish) {
        engine.stop();
        return;
      }
      startedRef.current = performance.now();
      timer = window.setTimeout(finish, LENGTH_MS + 900);
      changeRef.current?.();
    } catch {
      finish();
      setError("Your browser blocked audio. Allow sound for this site, then play again.");
    }
  }, []);

  return { playing, error, toggle, startedRef };
}
