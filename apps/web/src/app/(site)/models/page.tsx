import { ModelCards } from "@/components/model-cards";

export default function ModelsPage() {
  return (
    <section className="page">
      <h1 className="page-title max-w-[14ch]">Pick a voice. Keep writing.</h1>
      <p className="page-lead">
        Each model can write a phrase from nothing, or continue what you play in clavier.
      </p>
      <div className="mt-20">
        <ModelCards />
      </div>
    </section>
  );
}
