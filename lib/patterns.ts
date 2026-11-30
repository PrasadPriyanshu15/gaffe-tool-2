import { Payline } from "./types";
import { isScatter, isWild, visibleIndex } from "./reels";

/**
 * Fixed win-line pattern sets (Type 2). Each pattern is one row index (0-based,
 * top → bottom) per reel, i.e. the shaped payline the symbols must fall on.
 *
 * The two built-in sets were transcribed from the reference paytables:
 *   • 3-row grid → 25 lines
 *   • 4-row grid → 15 lines
 * Other grid heights start empty (the user builds their own).
 */

/** 3-row grid, 25 lines (rows 0=top, 1=middle, 2=bottom). */
const LINES_3ROW: number[][] = [
  [1, 1, 1, 1, 1], // 1
  [0, 0, 0, 0, 0], // 2
  [2, 2, 2, 2, 2], // 3
  [0, 1, 2, 1, 0], // 4
  [2, 1, 0, 1, 2], // 5
  [0, 0, 1, 2, 2], // 6
  [2, 2, 1, 0, 0], // 7
  [1, 0, 1, 2, 1], // 8
  [1, 2, 1, 0, 1], // 9
  [0, 1, 1, 1, 0], // 10
  [2, 1, 1, 1, 2], // 11
  [1, 0, 0, 1, 2], // 12
  [1, 2, 2, 1, 0], // 13
  [1, 1, 0, 1, 2], // 14
  [1, 1, 2, 1, 0], // 15
  [0, 0, 1, 2, 1], // 16
  [2, 2, 1, 0, 1], // 17
  [1, 0, 1, 2, 2], // 18
  [1, 2, 1, 0, 0], // 19
  [0, 0, 0, 1, 2], // 20
  [2, 2, 2, 1, 0], // 21
  [0, 1, 2, 2, 2], // 22
  [2, 1, 0, 0, 0], // 23
  [0, 1, 0, 1, 0], // 24
  [2, 1, 2, 1, 2], // 25
];

/** 4-row grid, 15 lines (rows 0=top … 3=bottom). */
const LINES_4ROW: number[][] = [
  [0, 0, 0, 0, 0], // 1
  [1, 1, 1, 1, 1], // 2
  [2, 2, 2, 2, 2], // 3
  [3, 3, 3, 3, 3], // 4
  [0, 1, 1, 1, 0], // 5
  [1, 2, 2, 2, 1], // 6
  [2, 3, 3, 3, 2], // 7
  [1, 0, 0, 0, 1], // 8
  [2, 1, 1, 1, 2], // 9
  [3, 2, 2, 2, 3], // 10
  [1, 2, 1, 2, 1], // 11
  [2, 1, 2, 1, 2], // 12
  [1, 0, 1, 0, 1], // 13
  [3, 2, 1, 2, 3], // 14
  [0, 1, 2, 1, 0], // 15
];

/** The built-in pattern set for a grid of `rows` height, keyed by row count. */
export function defaultPatternRows(rows: number): number[][] | null {
  if (rows === 3) return LINES_3ROW;
  if (rows === 4) return LINES_4ROW;
  return null;
}

/**
 * Build editable Payline objects for the built-in set matching `rows`, trimmed
 * to `numReels`. Returns [] when there is no built-in set for that grid height.
 */
export function defaultPatterns(rows: number, numReels: number): Payline[] {
  const set = defaultPatternRows(rows);
  if (!set) return [];
  return set.map((lineRows, i) => ({
    id: `line-${i + 1}`,
    name: `Line ${i + 1}`,
    rows: Array.from({ length: numReels }, (_, r) => lineRows[r] ?? lineRows[lineRows.length - 1] ?? 0),
  }));
}

/** One detected win: a symbol running along a pattern from reel 1. */
export type PatternWin = {
  patternId: string;
  patternName: string;
  symbol: string;
  /** Consecutive matching reels from reel 1 (2+). */
  count: number;
  /** How many of those reels are filled by a Wild substitution. */
  wildCount: number;
};

const clampRow = (row: number, rows: number) => Math.max(0, Math.min(row, rows - 1));

/**
 * Scan every pattern against the current board (`stops`) and report which lines
 * win: a symbol running 2+ reels from reel 1 along the pattern's shape, with
 * Wild substituting when `useWild` is on. Scatters never win on a line.
 */
export function detectPatternWins(
  reels: string[][],
  stops: number[],
  patterns: Payline[],
  offset: number,
  rows: number,
  useWild: boolean
): PatternWin[] {
  const wins: PatternWin[] = [];

  patterns.forEach((p) => {
    // Visible symbol on each reel where the pattern passes.
    const lineSymbols = reels.map((reel, r) => {
      const row = clampRow(p.rows[r] ?? offset, rows);
      const idx = visibleIndex(stops[r] ?? 0, offset, row, reel.length);
      return reel[idx];
    });

    // The paying symbol is the first non-wild, non-scatter symbol on the line.
    const target = lineSymbols.find((s) => !isWild(s) && !isScatter(s));
    if (!target) return;

    let count = 0;
    let wildCount = 0;
    for (const s of lineSymbols) {
      if (s === target) {
        count++;
      } else if (useWild && isWild(s)) {
        count++;
        wildCount++;
      } else {
        break;
      }
    }

    if (count >= 2) {
      wins.push({
        patternId: p.id,
        patternName: p.name,
        symbol: target,
        count,
        wildCount,
      });
    }
  });

  return wins;
}
