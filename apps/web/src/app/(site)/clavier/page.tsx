import Link from "next/link";
import { routes } from "@/lib/routes";

const PARTS = [
  ["Draw", "Click and drag notes, or drop a chord progression onto the grid."],
  [
    "Continue",
    "Select a few bars and fill them with AI. Your notes stay. The new ones arrive in amber.",
  ],
  ["Hear", "Play it in the browser, or export the audio and take it with you."],
];

export default function ClavierInfoPage() {
  return (
    <section className="page">
      <h1 className="page-title max-w-[13ch]">The piano roll that writes back.</h1>
      <p className="page-lead">
        Clavier is where you prompt Prelude with notes instead of words. Sketch a few bars, ask it to continue, keep what works.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={routes.app} className="pill pill-ink">
          Open clavier
        </Link>
        <Link href={routes.playground} className="pill pill-soft">
          Try the playground
        </Link>
      </div>
      <div className="mt-24 grid gap-x-12 gap-y-10 md:grid-cols-3">
        {PARTS.map(([title, body]) => (
          <div key={title}>
            <h2 className="font-display text-4xl">{title}</h2>
            <p className="mt-3 max-w-[34ch] text-lg text-neutral-600">{body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
