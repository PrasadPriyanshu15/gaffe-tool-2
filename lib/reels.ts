import { ParsedReelFile, ReelSet, ReelStripFile } from "./types";

/** The symbol name treated as the wild (case-insensitive match). */
export const WILD_NAME = "Wild";

export function isWild(name: string): boolean {
  return name.trim().toLowerCase() === WILD_NAME.toLowerCase();
}

/** Scatter symbols never take part in wild substitution. */
export function isScatter(name: string): boolean {
  return name.trim().toLowerCase().includes("scatter");
}

/** A validated reel-strip definition: display name + ordered symbol names. */
type RawDef = { name: string; symbols: string[] };

/** Matches a strip name ending in `reel<n>`, capturing the set prefix and number. */
const REEL_NAME_RE = /^(.*?)[ _-]*reel\s*0*(\d+)\s*$/i;
/** Matches a strip name like `Reel 3_A` / `reel3-B`, capturing number and set suffix. */
const REEL_SUFFIX_RE = /^\s*reel[\s_-]*0*(\d+)[\s_-]+(\S.*?)\s*$/i;

/** Split a strip name into its set label and reel number, or null if neither style matches. */
function matchReelName(name: string): { group: string; num: number } | null {
  const p = name.match(REEL_NAME_RE);
  if (p) return { group: (p[1] || "").trim(), num: parseInt(p[2], 10) };
  const s = name.match(REEL_SUFFIX_RE);
  if (s) return { group: s[2].trim(), num: parseInt(s[1], 10) };
  return null;
}

/**
 * Group validated definitions into one or more named reel sets. When every strip
 * is named `<prefix>reel<n>` and there are 2+ distinct prefixes, each prefix
 * becomes its own set (reels ordered by number). Otherwise all strips form a
 * single "Default" set, preserving their original order and names.
 */
function buildSets(defs: RawDef[]): ReelSet[] {
  const matches = defs.map((d) => matchReelName(d.name));

  if (matches.every((m) => m !== null)) {
    const order: string[] = [];
    const groups = new Map<string, { num: number; def: RawDef }[]>();
    matches.forEach((m, i) => {
      const prefix = m!.group;
      const num = m!.num;
      if (!groups.has(prefix)) {
        groups.set(prefix, []);
        order.push(prefix);
      }
      groups.get(prefix)!.push({ num, def: defs[i] });
    });

    if (order.length >= 2) {
      return order.map((prefix) => {
        const items = groups.get(prefix)!.slice().sort((a, b) => a.num - b.num);
        return {
          name: prefix || "Default",
          reelNames: items.map((it) => `Reel ${it.num}`),
          reels: items.map((it) => it.def.symbols),
        };
      });
    }
  }

  return [
    {
      name: "Default",
      reelNames: defs.map((d) => d.name),
      reels: defs.map((d) => d.symbols),
    },
  ];
}

/**
 * Parse an uploaded reel-strip file into one or more selectable reel sets.
 * Throws a descriptive Error if the shape is invalid.
 */
export function parseReelFile(raw: unknown): ParsedReelFile {
  const file = raw as ReelStripFile;

  if (!file || typeof file !== "object" || !Array.isArray(file.reelStripDefinitions)) {
    throw new Error('Expected an object with a "reelStripDefinitions" array.');
  }
  if (file.reelStripDefinitions.length === 0) {
    throw new Error("reelStripDefinitions is empty — no reels found.");
  }

  const defs: RawDef[] = file.reelStripDefinitions.map((def, i) => {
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
    return { name: def.name || `Reel ${i + 1}`, symbols };
  });

  return { sets: buildSets(defs) };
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
