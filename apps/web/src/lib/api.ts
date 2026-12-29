import { apiUrl } from "./routes";

export type Checkpoint = {
  path: string;
  name: string;
  model?: string;
  tokenizer?: string;
  parent?: string;
};

export type SynthNote = {
  pitch: number;
  start: number;
  duration: number;
  velocity: number;
};

export async function fetchCheckpoints(): Promise<{ checkpoints: Checkpoint[] }> {
  const r = await fetch(apiUrl("/api/checkpoints"));
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function continueNotes(payload: {
  notes: SynthNote[];
  checkpoint?: string;
  max_new_tokens: number;
  temperature: number;
  emotion: string;
  instrument?: string;
  tempo: number;
  range_start?: number;
  range_end?: number;
}) {
  const r = await post("/api/continue", () => ({
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }));
  return r.json() as Promise<{
    notes: SynthNote[];
    checkpoint?: string;
    model?: string;
    tokenizer?: string;
    emotion?: string;
    instrument?: string;
    midi_url?: string;
  }>;
}

function readError(err: unknown, fallback: string) {
  if (typeof err === "string" && err.trim()) return err;
  if (err && typeof err === "object" && "detail" in err) {
    const detail = (err as { detail: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail) && detail[0] && typeof detail[0] === "object" && "msg" in detail[0]) {
      return String((detail[0] as { msg: unknown }).msg);
    }
  }
  return fallback;
}

/** Same origin first, then the hosted model for static deployments. */
function endpoints(path: string) {
  const urls = [apiUrl(path)];
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") {
      urls.push(`https://notelm-api.onrender.com${path}`);
    }
  }
  return [...new Set(urls)];
}

async function post(path: string, init: () => RequestInit): Promise<Response> {
  let last = "The model could not be reached.";
  for (const url of endpoints(path)) {
    try {
      const r = await fetch(url, { method: "POST", ...init() });
      if (r.ok) return r;
      const err = await r.json().catch(() => null);
      last = readError(err, r.statusText || last);
    } catch (err) {
      last = err instanceof Error ? err.message : last;
    }
  }
  throw new Error(last);
}

export async function generatePhrase(payload?: {
  checkpoint?: string;
  max_new_tokens?: number;
  temperature?: number;
  emotion?: string;
  instrument?: string;
}) {
  const form = () => {
    const fd = new FormData();
    fd.append("max_new_tokens", String(payload?.max_new_tokens ?? 256));
    fd.append("temperature", String(payload?.temperature ?? 1.05));
    fd.append("top_k", "40");
    fd.append("context_len", "256");
    fd.append("emotion", payload?.emotion ?? "none");
    fd.append("instrument", payload?.instrument ?? "piano");
    if (payload?.checkpoint) fd.append("checkpoint", payload.checkpoint);
    return fd;
  };

  const r = await post("/api/generate", () => ({ body: form() }));
  return r.json() as Promise<{
    notes: SynthNote[];
    midi_url?: string;
    model?: string;
    emotion?: string;
  }>;
}
