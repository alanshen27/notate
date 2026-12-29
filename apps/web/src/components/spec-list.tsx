/** Name and value pairs, separated by a run of dots like a contents page. */
export function SpecList({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="space-y-4 text-lg">
      {rows.map(([name, value]) => (
        <div key={name} className="flex flex-wrap items-baseline gap-x-3">
          <dt className="text-neutral-600">{name}</dt>
          <span aria-hidden className="dot-leader hidden flex-1 sm:block" />
          <dd className="w-full font-medium sm:w-auto">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
