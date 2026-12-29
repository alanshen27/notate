/** An ink disc made of dots, heavier on one side like the logo. */
export function DotDisc({ across, solid }: { across: number; solid: boolean }) {
  const R = across / 2;
  const dots: { x: number; y: number; r: number }[] = [];
  const rows = Math.ceil(across / 0.866);
  for (let j = -rows; j <= rows; j++) {
    for (let i = -across; i <= across; i++) {
      const x = i + (j % 2 ? 0.5 : 0);
      const y = j * 0.866;
      const d = Math.hypot(x, y) / R;
      if (d > 1) continue;
      const edge = Math.min(1, (1 - d) * 3 + 0.35);
      const side = 0.72 + 0.28 * Math.min(1, Math.max(0, (x / R + 0.7) / 1.1));
      dots.push({ x, y, r: 0.47 * edge * side });
    }
  }
  return (
    <svg
      aria-hidden
      viewBox={`${-R - 0.5} ${-R - 0.5} ${across + 1} ${across + 1}`}
      style={{ width: `${across * 9}px`, maxWidth: "100%" }}
      className={solid ? "fill-ink" : "fill-neutral-300"}
    >
      {dots.map((d, i) => (
        <circle key={i} cx={d.x.toFixed(2)} cy={d.y.toFixed(2)} r={d.r.toFixed(2)} />
      ))}
    </svg>
  );
}
