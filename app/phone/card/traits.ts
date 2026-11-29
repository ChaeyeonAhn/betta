// Genome → words on the betta card: the body colour's name.

const COLOURS: [number, string][] = [
  [0.04, "red"], [0.1, "coral"], [0.16, "amber"], [0.24, "gold"], [0.42, "green"],
  [0.52, "teal"], [0.66, "blue"], [0.78, "violet"], [0.92, "magenta"], [1, "red"],
];

export function colourName(hue: number): string {
  const h = ((hue % 1) + 1) % 1;
  return COLOURS.find(([until]) => h <= until)?.[1] ?? "red";
}
