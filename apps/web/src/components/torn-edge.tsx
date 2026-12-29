const rand = (n: number) => {
  const s = Math.sin(n * 91.7) * 43758.5453;
  return s - Math.floor(s);
};

/** One long wet stroke of white, with the wobble of a hand and a few drags of the brush. */
const PATH = (() => {
  let d = "";
  for (let i = 0; i <= 150; i++) {
    const x = i * 8;
    const y =
      46 + 17 * Math.sin(x / 190 + 0.6) + 8 * Math.sin(x / 67) + 3 * Math.sin(x / 21) + (rand(i) - 0.5) * 3.4;
    d += `${i ? "L" : "M"}${x} ${y.toFixed(1)}`;
  }
  return `${d}V0H0Z`;
})();

export function TornEdge({ flip }: { flip?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1200 90"
      preserveAspectRatio="none"
      className={`absolute inset-x-0 z-[1] h-14 w-full fill-white sm:h-20 ${
        flip ? "-bottom-px -scale-100" : "-top-px"
      }`}
    >
      <path d={PATH} />
    </svg>
  );
}
