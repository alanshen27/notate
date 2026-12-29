import Link from "next/link";
import { Dive } from "@/components/landing/dive";
import { Phrase } from "@/components/landing/phrase";
import { ModelCards } from "@/components/model-cards";
import { TokenWeights } from "@/components/token-weights";
import { routes } from "@/lib/routes";

export default function HomePage() {
  return (
    <>
      <Dive
        inside={
          <div className="max-w-[25rem]">
            <h2 className="section-title">Inside Prelude</h2>
            <p className="mt-4 text-lg text-neutral-700">
              Notes go in at the bottom. They pass through 8 layers, each 512 wide, and the next note
              comes out at the top. Every dot here is one of those 4,096 channels.
            </p>
            <Link href={routes.models} className="text-link mt-4 inline-block text-lg">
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

      <section className="px-6 pt-36 sm:px-10">
        <div className="mx-auto max-w-[1320px]">
          <h2 className="section-title max-w-[17ch]">A wrong note costs more than a loud one.</h2>
          <p className="mt-6 max-w-[56ch] text-lg text-neutral-600">
            Prelude reads music as five kinds of token. In training, a mistake in pitch counts about
            seven times as much as a mistake in how hard the key was struck.
          </p>
          <div className="mt-14">
            <TokenWeights />
          </div>
          <Link href={routes.research} className="text-link mt-12 inline-block text-lg">
            How we train
          </Link>
        </div>
      </section>

      <section id="models" className="scroll-mt-24 px-6 pt-36 sm:px-10">
        <div className="mx-auto max-w-[1320px]">
          <h2 className="section-title max-w-[20ch]">One base model. <br />Three in development.</h2>
          <div className="mt-8">
            <ModelCards />
          </div>
          <Link href={routes.models} className="text-link mt-12 inline-block text-lg">
            Prelude&rsquo;s model card
          </Link>
        </div>
      </section>

      <section id="clavier" className="scroll-mt-24 px-6 pt-36 sm:px-10">
        <div className="mx-auto max-w-[1320px]">
          <h2 className="section-title">Try the research.</h2>
          <div className="mt-12 grid gap-x-16 gap-y-14 md:grid-cols-2">
            <div>
              <h3 className="font-display text-4xl">Playground</h3>
              <p className="mt-4 max-w-[38ch] text-lg text-neutral-600">
                Give Prelude a few notes, or none, and hear what it writes next.
              </p>
              <Link href={routes.playground} className="text-link mt-5 inline-block text-lg">
                Open playground
              </Link>
            </div>
            <div>
              <h3 className="font-display text-4xl">Clavier</h3>
              <p className="mt-4 max-w-[38ch] text-lg text-neutral-600">
                A full piano roll for longer pieces. Fill any bars you like, keep what works and export
                the audio.
              </p>
              <Link href={routes.app} className="text-link mt-5 inline-block text-lg">
                Open clavier
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
