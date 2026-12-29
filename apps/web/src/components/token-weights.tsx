import { TOKENS } from "@/lib/prelude";

/** Area of each dot is that token's weight in the training loss. */
export function TokenWeights() {
  return (
    <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-5">
      {TOKENS.map((t) => {
        const size = Math.sqrt(t.weight / 2.5) * 124;
        return (
          <li key={t.name} className="flex items-center gap-5 sm:block">
            <div className="flex w-28 shrink-0 justify-center sm:h-36 sm:w-auto sm:items-end sm:justify-start">
              <span
                aria-hidden
                className="block max-h-24 max-w-24 rounded-full sm:max-h-none sm:max-w-none"
                style={{
                  width: size,
                  height: size,
                  background: t.name === "Pitch" ? "var(--color-flare)" : "#000",
                }}
              />
            </div>
            <div className="sm:mt-5">
              <h3 className="font-dot text-3xl">{t.name}</h3>
              <p className="mt-1 text-neutral-600">{t.says}</p>
              <p className="mt-1 font-medium">{t.weight}× loss</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
