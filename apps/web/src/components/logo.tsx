import Link from "next/link";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-6",
  md: "size-8",
  lg: "size-12",
} as const;

// x, y, radius. Same drawing as app/icon.svg.
const DOTS = [
  [9.19, 4.62, 2.84],
  [15.5, 4.62, 2.84],
  [21.8, 4.62, 2.84],
  [28.1, 4.62, 2.84],
  [9.19, 10.93, 2.84],
  [28.1, 10.93, 2.84],
  [9.19, 17.23, 2.84],
  [28.1, 17.23, 2.84],
  [6.55, 24.67, 5.55],
  [25.45, 24.67, 5.55],
];

/** Two beamed notes in ten dots, which also make an "n". One colour, so it works anywhere. */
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
