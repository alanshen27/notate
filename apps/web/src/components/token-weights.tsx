import { TOKENS } from "@/lib/prelude";

const PITCH = 8;

function DottedDisc({ size, color }: { size: number; color: string }) {
  const R = size / 2;
  const rows = Math.ceil(R / (PITCH * 0.866));
  const dots: [number, number, number][] = [];
  for (let j = -rows; j <= rows; j++) {
    for (let i = -rows - 1; i <= rows + 1; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * PITCH;
      const y = j * PITCH * 0.866;
      const inside = R - Math.hypot(x, y);
      if (inside < 1) continue;
      dots.push([x, y, Math.min(3.7, 1.2 + inside * 0.3)]);
    }
  }
  return (
    <svg
      aria-hidden
      viewBox={`${-R} ${-R} ${size} ${size}`}
      className="h-auto max-w-24 sm:max-w-none"
      style={{ width: size, fill: color }}
    >
      {dots.map(([x, y, r]) => (
        <circle key={`${x},${y}`} cx={x.toFixed(1)} cy={y.toFixed(1)} r={r.toFixed(2)} />
      ))}
    </svg>
  );
}

/** Area of each dot is that token's weight in the training loss. */
export function TokenWeights() {
  return (
    <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-5">
      {TOKENS.map((t) => {
        const size = Math.sqrt(t.weight / 2.5) * 124;
        return (
          <li key={t.name} className="flex items-center gap-5 sm:block">
            <div className="flex w-28 shrink-0 justify-center sm:h-36 sm:w-auto sm:items-end sm:justify-start">
              <DottedDisc size={size} color={t.name === "Pitch" ? "var(--color-flare)" : "#000"} />
            </div>
            <div className="sm:mt-5">
              <h3 className="font-dot text-3xl">{t.name}</h3>
              <p className="mt-1 text-neutral-600">{t.says}</p>
              <p className="mt-1 font-medium">{t.weight}× loss</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
