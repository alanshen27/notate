import type { Metadata } from "next";
import Link from "next/link";
import { TokenWeights } from "@/components/token-weights";
import { CODE_URL } from "@/lib/prelude";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Research",
  description: "How notate represents, trains and evaluates models that write symbolic music.",
};

export default function ResearchPage() {
  return (
    <article className="page">
      <h1 className="page-title max-w-[14ch]">
        Music as <span className="whitespace-nowrap">next-note</span> prediction.
      </h1>
      <p className="page-lead">
        Most music AI takes a sentence and returns finished audio. We work on the layer underneath:
        the notes themselves, which a musician can read, change and keep.
      </p>

      <section className="mt-28">
        <h2 className="section-title">Notes as tokens</h2>
        <p className="prose-lab">
          We use a REMI-style vocabulary. Time is counted in bars and sixteenth-note positions
          instead of milliseconds, so the model sees rhythm the way a score writes it. Some
          mistakes also count more than others in training: the bigger the disc, the more a mistake
          there counts.
        </p>
        <div className="mt-14">
          <TokenWeights />
        </div>
        <p className="prose-lab pt-8">
          Pitch gets a second penalty on top. An extra loss compares only the note name, ignoring
          the octave, so C against C sharp is an expensive mistake and C against a higher C is a
          cheaper one.
        </p>
      </section>

      <section className="mt-28 grid gap-x-20 gap-y-20 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-5xl">Pretraining</h2>
          <p className="prose-lab">
            Prelude is a causal Transformer: 8 layers, rotary positions, 25.4 million parameters. It
            is small enough to answer on a CPU, which is how the playground serves it.
          </p>
        </div>
        <div>
          <h2 className="font-display text-5xl">Data</h2>
          <p className="prose-lab">
            The training pipeline covers public MIDI collections: POP909, Pop1K7, EMOPIA, MAESTRO,
            ASAP, ADL Piano, GiantMIDI-Piano, ATEPP and PDMX. Files are split 90 to 10, and each
            file sits on one side only.
          </p>
        </div>
        <div>
          <h2 className="font-display text-5xl">Infilling</h2>
          <p className="prose-lab">
            Composers rarely write left to right. Canon is an encoder-decoder with 6 layers on each
            side. The encoder reads the music before and after a gap, and the decoder writes the
            bars between. It pretrains on all instruments, then fine-tunes on piano.
          </p>
        </div>
        <div>
          <h2 className="font-display text-5xl">Open questions</h2>
          <p className="prose-lab">
            Loss tells us a note was likely, not that it was good. We want a way to measure whether
            a continuation keeps the idea it was given, and whether scale alone gets a small model
            to hold a form longer than a few bars.
          </p>
        </div>
      </section>

      <div className="mt-24 flex flex-wrap gap-3">
        <a href={CODE_URL} className="pill pill-ink">
          Read the code
        </a>
        <Link href={routes.models} className="pill pill-soft">
          See the models
        </Link>
      </div>
    </article>
  );
}
