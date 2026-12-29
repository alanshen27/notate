import Link from "next/link";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-7",
  md: "size-9",
  lg: "size-12",
} as const;

/** Two notes, then the predicted one. Same drawing as app/icon.svg. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={className}>
      <circle cx={5} cy={23.5} r={4} fill="currentColor" />
      <circle cx={14} cy={17.5} r={5} fill="currentColor" />
      <circle cx={25} cy={10.5} r={6.5} fill="#e5261f" />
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
