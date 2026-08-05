import { ParsedReels, ReelStripFile } from "./types";

/** The symbol name treated as the wild (case-insensitive match). */
export const WILD_NAME = "Wild";

export function isWild(name: string): boolean {
  return name.trim().toLowerCase() === WILD_NAME.toLowerCase();
}

/** Scatter symbols never take part in wild substitution. */
export function isScatter(name: string): boolean {
  return name.trim().toLowerCase().includes("scatter");
}

/**
 * Parse an uploaded reel-strip file into the internal model.
 * Throws a descriptive Error if the shape is invalid.
 */
export function parseReelFile(raw: unknown): ParsedReels {
  const file = raw as ReelStripFile;

  if (!file || typeof file !== "object" || !Array.isArray(file.reelStripDefinitions)) {
    throw new Error('Expected an object with a "reelStripDefinitions" array.');
  }
  if (file.reelStripDefinitions.length === 0) {
    throw new Error("reelStripDefinitions is empty — no reels found.");
  }

  const reelNames: string[] = [];
  const reels: string[][] = [];

  file.reelStripDefinitions.forEach((def, i) => {
    if (!def || !Array.isArray(def.stops)) {
      throw new Error(`Reel #${i + 1} is missing a "stops" array.`);
    }
    const symbols = def.stops.map((s, j) => {
      if (!s || typeof s.name !== "string") {
        throw new Error(`Reel #${i + 1}, stop #${j + 1} has no "name".`);
      }
      return s.name;
    });
    if (symbols.length === 0) {
      throw new Error(`Reel #${i + 1} has no stops.`);
    }
    reelNames.push(def.name || `Reel ${i + 1}`);
    reels.push(symbols);
  });

  return { reelNames, reels };
}

/** Distinct symbol names across all reels, in first-seen order. */
export function distinctSymbols(reels: string[][]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  reels.forEach((reel) =>
    reel.forEach((sym) => {
      if (!seen.has(sym)) {
        seen.add(sym);
        out.push(sym);
      }
    })
  );
  return out;
}

/**
 * Strip index shown at a given visible row.
 * Row `offset` shows reel[stop]; rows above/below shift accordingly.
 */
export function visibleIndex(
  stop: number,
  offset: number,
  row: number,
  len: number
): number {
  return (((stop + (row - offset)) % len) + len) % len;
}
