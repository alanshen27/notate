/** Facts about the released checkpoint. Sources: src/models/transformer.py, src/utils. */
export const PRELUDE_SPEC = [
  ["Type", "Decoder-only Transformer, base pretrain"],
  ["Parameters", "25.4 million"],
  ["Layers", "8, each 512 wide with 8 heads"],
  ["Positions", "Rotary (RoPE)"],
  ["Vocabulary", "162 tokens"],
  ["Training window", "2,048 tokens"],
  ["Input and output", "Symbolic notes (MIDI), not audio"],
  ["License", "MIT"],
] as const;

export const WEIGHTS_URL =
  "https://github.com/alanshen27/notate/tree/main/src/checkpoints/transformer/remi";
export const CODE_URL = "https://github.com/alanshen27/notate";

/** Loss weight per token family, from src/utils/music_loss.py. */
export const TOKENS = [
  { name: "Bar", says: "a new bar starts", weight: 2 },
  { name: "Position", says: "where in the bar", weight: 2 },
  { name: "Pitch", says: "which key", weight: 2.5 },
  { name: "Velocity", says: "how hard", weight: 0.35 },
  { name: "Duration", says: "how long", weight: 1.3 },
] as const;
