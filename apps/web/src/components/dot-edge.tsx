import { cn } from "@/lib/utils";

const ROWS = 14;
const PITCH = 16;

/** One colour dissolving into the next through dots that grow until they merge. */
export function DotEdge({ color, className }: { color: string; className?: string }) {
  return (
    <div aria-hidden className={cn("relative overflow-hidden", className)}>
      {Array.from({ length: ROWS }, (_, i) => {
        const r = 0.8 + Math.pow((i + 1) / ROWS, 1.1) * 10.6;
        return (
          <div
            key={i}
            style={{
              height: PITCH * 2,
              marginTop: i ? -PITCH : 0,
              backgroundImage: `radial-gradient(circle, ${color} ${r}px, transparent ${r + 0.6}px)`,
              backgroundSize: `${PITCH}px ${PITCH * 2}px`,
              backgroundPosition: `${i % 2 ? PITCH / 2 : 0}px 0`,
            }}
          />
        );
      })}
      <div style={{ height: PITCH, marginTop: -PITCH, background: color }} />
    </div>
  );
}
