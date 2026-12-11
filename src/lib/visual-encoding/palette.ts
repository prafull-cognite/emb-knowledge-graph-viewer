/**
 * Locked master palette for node-type colours (spec 003, Visual design v1.0).
 * Okabe–Ito-derived: colour-blind-safe, no grey (reads disabled),
 * no saturated alarm-red, no red/green-only distinctions.
 */
export const BASE_PALETTE: string[] = [
  '#0072B2', // blue
  '#E69F00', // orange
  '#009E73', // bluish-green
  '#CC79A7', // reddish-purple
  '#56B4E9', // sky-blue
  '#D55E00', // vermillion
  '#F0E442', // yellow
  '#D81B60', // magenta
];

/** Colours that must never be assigned to a real view type. */
export const RESERVED_COLOURS: ReadonlySet<string> = new Set([
  '#4B5563', // grey — disabled/hidden
  '#94A3B8', // slate grey — placeholder
  '#64748B', // slate
  '#DC2626', // alarm red
  '#EF4444', // red
]);

function parseHex(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const c = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

/** Mix a colour toward white (amount 0–1) — family shade generation. */
export function mixWithWhite(hex: string, amount: number): string {
  const [r, g, b] = parseHex(hex);
  return toHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
}

/** Mix a colour toward black (amount 0–1) — family shade generation. */
export function mixWithBlack(hex: string, amount: number): string {
  const [r, g, b] = parseHex(hex);
  return toHex(r * (1 - amount), g * (1 - amount), b * (1 - amount));
}

/**
 * Candidate colours in allocation order: each base colour followed by its
 * family shades (30% white, 55% white, 25% black). Locked sequence, spec 003.
 */
export interface PaletteCandidate {
  color: string;
  base: string;
}

export function candidateColours(): PaletteCandidate[] {
  const out: PaletteCandidate[] = [];
  for (const base of BASE_PALETTE) {
    out.push({ color: base, base });
    out.push({ color: mixWithWhite(base, 0.3), base });
    out.push({ color: mixWithWhite(base, 0.55), base });
    out.push({ color: mixWithBlack(base, 0.25), base });
  }
  return out;
}
