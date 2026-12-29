import Link from "next/link";
import { DotEdge } from "@/components/dot-edge";
import { Dive } from "@/components/landing/dive";
import { Phrase } from "@/components/landing/phrase";
import { ModelCards } from "@/components/model-cards";
import { routes } from "@/lib/routes";

export default function HomePage() {
  return (
    <>
      <Dive>
        <h1 className="font-dot max-w-[9ch] text-[clamp(3rem,8.2vw,8rem)] leading-[0.92]">
          Hear a phrase. Or write one.
        </h1>
        <p className="mt-6 max-w-[34ch] text-lg text-neutral-700 sm:text-xl">
          notate is a co-writer for piano. Play a few bars and it writes the next ones.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={routes.playground} className="pill pill-ink">
            Generate a phrase
          </Link>
          <Link href={routes.app} className="pill pill-soft">
            Open clavier
          </Link>
        </div>
      </Dive>

      <Phrase />
      <div className="bg-flare">
        <DotEdge color="#fff" />
      </div>

      <section id="models" className="scroll-mt-24 px-6 pt-16 sm:px-10">
        <div className="mx-auto max-w-[1320px]">
          <h2 className="font-dot text-[clamp(2.25rem,6vw,5.25rem)] leading-none">
            Four voices, one out now.
          </h2>
          <div className="mt-14">
            <ModelCards />
          </div>
        </div>
      </section>

      <section id="clavier" className="scroll-mt-24 px-6 pt-32 sm:px-10">
        <div className="mx-auto grid max-w-[1320px] gap-x-16 gap-y-14 md:grid-cols-2">
          <div>
            <h2 className="font-dot text-[clamp(2.25rem,4.6vw,4rem)] leading-none">Playground</h2>
            <p className="mt-4 max-w-[38ch] text-lg text-neutral-600">
              No grid. Pick a mood, press once, and a new phrase plays.
            </p>
            <Link href={routes.playground} className="text-link mt-5 inline-block text-lg">
              Open playground
            </Link>
          </div>
          <div>
            <h2 className="font-dot text-[clamp(2.25rem,4.6vw,4rem)] leading-none">Clavier</h2>
            <p className="mt-4 max-w-[38ch] text-lg text-neutral-600">
              The full piano roll. Draw your notes, ask for the next bars, keep what you like and
              export it.
            </p>
            <Link href={routes.app} className="text-link mt-5 inline-block text-lg">
              Open clavier
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
