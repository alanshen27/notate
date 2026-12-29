import Link from "next/link";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-6",
  md: "size-8",
  lg: "size-12",
} as const;

// x, y, radius. app/icon.svg is the same idea with nine dots, for small sizes.
const DOTS = [
  [15.81, 3.35, 2.6],
  [11.61, 7.54, 2.66],
  [7.42, 11.74, 1.73],
  [3.23, 15.93, 1.11],
  [20.0, 7.54, 1.73],
  [15.81, 11.74, 2.66],
  [11.61, 15.93, 2.6],
  [7.42, 20.12, 1.63],
  [24.19, 11.74, 1.12],
  [20.0, 15.93, 1.82],
  [15.81, 20.12, 2.71],
  [11.61, 24.31, 2.54],
  [28.38, 15.93, 1.49],
  [24.19, 20.12, 1.14],
  [20.0, 24.31, 1.92],
  [15.81, 28.5, 2.75],
];

/** Drift: a wave passing through a diamond of dots. One colour, so it works anywhere. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" fill="currentColor" className={className}>
      {DOTS.map(([x, y, r]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={r} />
      ))}
    </svg>
  );
}

export function Logo({
  href = routes.home,
  size = "md",
}: {
  href?: string;
  size?: keyof typeof SIZES;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5" aria-label="notate home">
      <Mark className={cn("shrink-0", SIZES[size])} />
      <span className="text-[1.35rem] leading-none font-semibold tracking-[-0.045em]">notate</span>
    </Link>
  );
}
