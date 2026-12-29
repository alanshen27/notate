import Link from "next/link";
import { Dive } from "@/components/landing/dive";
import { Phrase } from "@/components/landing/phrase";
import { Score } from "@/components/landing/score";
import { routes } from "@/lib/routes";

const TOOLS = [
  {
    name: "Playground",
    says: "Give Prelude a few notes, or none, and hear what it writes next.",
    go: "Open playground",
    href: routes.playground,
    art: "/art/pond-near.webp",
    at: "50% 50%",
  },
  {
    name: "Clavier",
    says: "A full piano roll for longer pieces. Fill any bars you like, keep what works and export the audio.",
    go: "Open clavier",
    href: routes.app,
    art: "/art/pond-small.webp",
    at: "0% 50%",
  },
];

export default function HomePage() {
  return (
    <>
      <Dive
        inside={
          <div className="max-w-[25rem]">
            <h2 className="section-title whitespace-nowrap">Inside Prelude</h2>
            <p className="mt-5 text-lg text-balance text-white/80">
              Eight layers, 512 channels in each, and a fleck of paint for every one.
            </p>
            <Link href={routes.models} className="pill pill-paper mt-7">
              Read the model card
            </Link>
          </div>
        }
      >
        <h1 className="font-display max-w-[11ch] text-[clamp(3rem,8vw,7.75rem)] leading-[0.92]">
          Teaching models to write music.
        </h1>
        <p className="mt-6 max-w-[38ch] text-lg text-balance sm:text-xl">
          notate is an AI lab for written music. Our base model, Prelude, reads notes and predicts
          the next one.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={routes.playground} className="pill pill-paper">
            Try Prelude
          </Link>
          <Link href={routes.research} className="pill pill-ink">
            Read the research
          </Link>
        </div>
      </Dive>

      <Phrase />

      <Score />

      <section id="clavier" className="scroll-mt-24 chapter px-6 sm:px-10">
        <div className="mx-auto max-w-[1320px]">
          <h2 className="section-title">Try the research.</h2>
          <div className="mt-12 grid gap-x-12 gap-y-16 sm:grid-cols-2 lg:gap-x-20">
            {TOOLS.map((tool) => (
              <Link key={tool.name} href={tool.href} className="group block">
                <span className="blot">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={tool.art} alt="" loading="lazy" style={{ objectPosition: tool.at }} />
                </span>
                <h3 className="font-display mt-8 text-4xl">{tool.name}</h3>
                <p className="mt-3 max-w-[38ch] text-lg text-neutral-600">{tool.says}</p>
                <span className="text-link mt-5 inline-block text-lg">{tool.go}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
