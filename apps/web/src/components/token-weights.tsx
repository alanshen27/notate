import { TOKENS } from "@/lib/prelude";

const STEP = 9;
const LARGEST = 170;
const HUES: Record<string, string[]> = {
  Bar: ["#14465a", "#1f5f74", "#34709a"],
  Position: ["#34709a", "#4f86b8", "#6a7fcf"],
  Pitch: ["#c94f78", "#e58aa6", "#e9a3b4"],
  Velocity: ["#2b6b57", "#5a9277", "#7fae8d"],
  Duration: ["#6a7fcf", "#8d86d6", "#a08fd9"],
};

/** A round of short dabs, all brushed the same way about the centre. */
function Daub({ name, size, width }: { name: string; size: number; width: string }) {
  const R = size / 2;
  const span = Math.ceil(R / STEP) + 1;
  const dabs = [];
  for (let j = -span; j <= span; j++) {
    for (let i = -span; i <= span; i++) {
      const grain = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1;
      const x = (i + (j % 2 ? 0.5 : 0) + (grain - 0.5) * 0.6) * STEP;
      const y = (j * 0.866 + (((grain * 7) % 1) - 0.5) * 0.6) * STEP;
      const inside = R - Math.hypot(x, y);
      if (inside < 3) continue;
      const r = Math.min(5.4, 2 + inside * 0.35);
      const turn = (Math.atan2(y, x) * 180) / Math.PI + 90 + (grain - 0.5) * 50;
      dabs.push(
        <ellipse
          key={`${i},${j}`}
          rx={(r * 1.45).toFixed(1)}
          ry={(r * 0.66).toFixed(1)}
          fill={HUES[name][Math.floor(grain * 3)]}
          transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(0)})`}
        />
      );
    }
  }
  return (
    <svg
      aria-hidden
      viewBox={`${-R} ${-R} ${size} ${size}`}
      className="h-auto overflow-visible"
      style={{ width }}
    >
      {dabs}
    </svg>
  );
}

/** Area of each round is that token's weight in the training loss. */
export function TokenWeights() {
  return (
    <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-5">
      {TOKENS.map((t) => {
        const size = Math.sqrt(t.weight / 2.5) * LARGEST;
        return (
          <li key={t.name} className="flex items-center gap-5 sm:block">
            <div className="flex w-28 shrink-0 justify-center sm:aspect-square sm:w-[88%] sm:items-end sm:justify-start">
              <Daub name={t.name} size={size} width={`${(size / LARGEST) * 100}%`} />
            </div>
            <div className="sm:mt-5">
              <h3 className="font-display text-3xl">{t.name}</h3>
              <p className="mt-1 text-neutral-600">{t.says}</p>
              <p className="mt-1 font-medium">Counts {t.weight}×</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
