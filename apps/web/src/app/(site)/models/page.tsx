import type { Metadata } from "next";
import Link from "next/link";
import { ModelCards } from "@/components/model-cards";
import { SpecList } from "@/components/spec-list";
import { PRELUDE_SPEC, WEIGHTS_URL } from "@/lib/prelude";
import { routes } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Models",
  description: "Prelude is notate's base model for symbolic music. Three more are in development.",
};

export default function ModelsPage() {
  return (
    <section className="page">
      <h1 className="page-title">Models</h1>
      <div className="mt-10">
        <ModelCards />
      </div>

      <div className="mt-32 grid gap-x-20 gap-y-12 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h2 className="section-title">Prelude</h2>
          <p className="mt-6 max-w-[44ch] text-lg text-neutral-700">
            Prelude is a base model. It has learned one thing, which note is likely to follow, and
            has not been tuned to take instructions or suit anyone&rsquo;s taste. Give it bars and
            it continues them. Give it nothing and it starts from silence.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={routes.playground} className="pill pill-ink">
              Try Prelude
            </Link>
            <a href={WEIGHTS_URL} className="pill pill-soft">
              Get the weights
            </a>
          </div>
        </div>
        <SpecList rows={PRELUDE_SPEC} />
      </div>

      <div className="mt-28 grid gap-x-20 gap-y-12 text-lg text-neutral-700 md:grid-cols-2">
        <div>
          <h3 className="font-display text-4xl text-black">Good for</h3>
          <p className="mt-4 max-w-[46ch]">
            Continuing a piano sketch, sampling short phrases, and as a starting point for
            fine-tuning on your own MIDI.
          </p>
        </div>
        <div>
          <h3 className="font-display text-4xl text-black">Limits</h3>
          <p className="mt-4 max-w-[46ch]">
            It writes in 4/4 on a sixteenth-note grid, so triplets and free time get rounded. It
            only sees what comes before, so it cannot fill a gap. That is what Canon is for.
          </p>
        </div>
      </div>
    </section>
  );
}
