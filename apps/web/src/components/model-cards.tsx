import Link from "next/link";
import { DotDisc } from "@/components/dot-disc";
import { routes } from "@/lib/routes";

const MODELS = [
  {
    name: "Prelude",
    blurb: "The not-finished Chaconne. Play a few bars and it plays what comes next.",
    available: true,
    across: 9,
  },
  {
    name: "Chaconne",
    blurb: "Prelude, bigger. Still in the studio.",
    available: false,
    across: 14,
  },
  {
    name: "Canon",
    blurb: "Bigger again. Fills a gap in the middle of a phrase, not only the ending.",
    available: false,
    across: 20,
  },
  {
    name: "Sinfonia",
    blurb: "Bigger, and for more than piano.",
    available: false,
    across: 27,
  },
];

/** Discs grow with the model. Black is out now, grey is on the way. */
export function ModelCards() {
  return (
    <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.15fr_1.35fr]">
      {MODELS.map((m) => (
        <li key={m.name} className="flex flex-col">
          <div className="flex items-end pb-6 lg:h-64">
            <DotDisc across={m.across} solid={m.available} />
          </div>
          <h3 className="font-dot text-4xl">{m.name}</h3>
          <p className="mt-2 max-w-[30ch] text-neutral-600">{m.blurb}</p>
          {m.available ? (
            <Link href={routes.playground} className="text-link mt-4 self-start">
              Hear Prelude
            </Link>
          ) : (
            <p className="mt-4 text-neutral-500">Coming soon</p>
          )}
        </li>
      ))}
    </ul>
  );
}
